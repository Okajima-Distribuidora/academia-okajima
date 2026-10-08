import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { parse } from 'dotenv';
import mysql from 'mysql2/promise';
import { Upload } from 'tus-js-client';

export function normalizeLocation(value) {
  let text = String(value ?? '').trim();
  try { text = decodeURIComponent(text); } catch { return null; }
  if (/^https?:\/\//i.test(text)) text = new URL(text).pathname;
  text = text.replaceAll('\\', '/').replace(/^\/+/, '');
  return /^upload\/videos\/\d{4}\/\d{2}\/[\w.-]+$/i.test(text) ? text : null;
}

export function matchVideo(relative, rows) {
  const matches = rows.filter(row => normalizeLocation(row.video_location) === relative);
  return matches.length === 1
    ? { kind: 'matched', id: String(matches[0].id), previousVimeo: matches[0].vimeo || '', title: matches[0].title, description: matches[0].description || '', thumbnail: matches[0].thumbnail }
    : { kind: matches.length ? 'ambiguous' : 'unmatched', ids: matches.map(row => String(row.id)) };
}

export function eligibleUpdates(items) {
  return items.filter(item => item.match.kind === 'matched' && item.status === 'ready' && /^\d+$/.test(item.vimeoId || ''))
    .map(item => ({ id: item.match.id, vimeo: item.vimeoId, previousVimeo: item.match.previousVimeo, video_location: item.relative }));
}

function atomicJson(file, value) {
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.renameSync(`${file}.tmp`, file);
}

async function hashFile(file) {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

function listFiles(root) {
  return fs.readdirSync(root, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(root, entry.name);
    return entry.isDirectory() ? listFiles(file) : entry.isFile() && /\.(mp4|mov|m4v|webm|avi|mkv)$/i.test(entry.name) ? [file] : [];
  }).sort();
}

async function main() {
  const { values: args } = parseArgs({ options: {
    upload: { type: 'boolean', default: false },
    'status-only': { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
    source: { type: 'string', default: 'C:/Users/Okajima/Documents/academia-okajima-old' },
    env: { type: 'string', default: '.env.local' },
    output: { type: 'string', default: '.local/shorts-vimeo' },
    limit: { type: 'string' },
  } });
  if (args.help) {
    console.log('node scripts/migrate-legacy-videos.mjs [--upload | --status-only] [--limit 1] [--env .env.local] [--source CAMINHO] [--output CAMINHO]\nSem --upload: somente inventário e leitura do banco dev. Nunca escreve no banco.');
    return;
  }
  if (args.upload && args['status-only']) throw new Error('Escolha --upload ou --status-only.');
  const limit = args.limit === undefined ? Infinity : Number(args.limit);
  if (!(limit > 0) || (limit !== Infinity && !Number.isInteger(limit))) throw new Error('--limit deve ser inteiro positivo.');
  // Read only the explicitly selected environment; never inherit a production DATABASE_URL.
  const env = parse(fs.readFileSync(path.resolve(args.env)));
  const dbUrl = new URL(env.DATABASE_URL);
  if (dbUrl.protocol !== 'mysql:' || !['127.0.0.1', 'localhost', '[::1]'].includes(dbUrl.hostname)) throw new Error('Este script exige um banco dev MySQL local.');
  const source = path.resolve(args.source);
  const output = path.resolve(args.output);
  fs.mkdirSync(output, { recursive: true });
  const lockPath = path.join(output, 'run.lock');
  let lock;
  try { lock = fs.openSync(lockPath, 'wx'); } catch { throw new Error('Outra execução ou lock antigo encontrado. Consulte a documentação antes de remover run.lock.'); }
  fs.writeFileSync(lock, String(process.pid));
  try {
    const statePath = path.join(output, 'state.json');
    const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {
      version: 1, source, database: `${dbUrl.host}${dbUrl.pathname}`, folders: {}, items: [],
    };
    if (state.version !== 1 || state.source !== source || state.database !== `${dbUrl.host}${dbUrl.pathname}`) throw new Error('Estado pertence a outra origem ou banco. Use outra pasta --output.');
    const save = () => {
      state.updatedAt = new Date().toISOString();
      atomicJson(statePath, state);
      atomicJson(path.join(output, 'updates-vimeo.json'), eligibleUpdates(state.items));
      atomicJson(path.join(output, 'report.json'), state.items.map(({ uploadUrl, ...item }) => item));
    };
    const connection = await mysql.createConnection({ uri: env.DATABASE_URL, connectTimeout: 5000, multipleStatements: false });
    let rows;
    try {
      [rows] = await connection.query('SELECT id, video_location, vimeo, title, description, thumbnail FROM videos');
    } finally { await connection.end(); }
    const files = listFiles(path.join(source, 'upload', 'videos'));
    for (const file of files) {
      const relative = path.relative(source, file).replaceAll('\\', '/');
      if (!normalizeLocation(relative)) throw new Error(`Caminho fora do padrão ANO/MÊS: ${relative}`);
      const sha256 = await hashFile(file);
      const existing = state.items.find(item => item.relative === relative);
      const match = matchVideo(relative, rows);
      if (existing) {
        if (existing.sha256 !== sha256) throw new Error(`Arquivo mudou desde o inventário: ${relative}`);
        // Freeze original eligibility; a later INSERT must never become an update candidate.
        if (existing.match.kind === 'matched' && (match.kind !== 'matched' || match.id !== existing.match.id || match.previousVimeo !== existing.match.previousVimeo)) throw new Error(`Correspondência no banco mudou: ${relative}. Revise o estado antes de continuar.`);
      } else {
        state.items.push({ relative, sha256, size: fs.statSync(file).size, match, folder: `Shorts/${relative.split('/')[2]}/${relative.split('/')[3]}`, status: 'pending' });
      }
    }
    if (state.items.some(item => !files.includes(path.join(source, item.relative)))) throw new Error('Arquivo do inventário ausente. Restaure a origem antes de continuar.');
    save();
    console.log(`Banco dev: ${dbUrl.host}${dbUrl.pathname}\n${state.items.length} arquivos | ${state.items.filter(x => x.match.kind === 'matched').length} correspondências | ${state.items.filter(x => x.match.kind === 'ambiguous').length} ambiguidades.`);
    if (!args.upload && !args['status-only']) { console.log(`Inventário salvo em ${output}. Para enviar: acrescente --upload.`); return; }
    if (!env.VIMEO_ACCESS_TOKEN) throw new Error('VIMEO_ACCESS_TOKEN ausente no arquivo de ambiente selecionado.');
    async function api(uri, method = 'GET', body) {
      const url = new URL(uri, 'https://api.vimeo.com');
      if (url.origin !== 'https://api.vimeo.com') throw new Error('URL API inválida.');
      const response = await fetch(url, { method, redirect: 'error', signal: AbortSignal.timeout(60000), headers: {
        Authorization: `Bearer ${env.VIMEO_ACCESS_TOKEN}`, Accept: 'application/vnd.vimeo.*+json;version=3.4', 'Content-Type': 'application/json',
      }, body: body === undefined ? undefined : JSON.stringify(body) });
      if (!response.ok) throw new Error(`Vimeo HTTP ${response.status} em ${method} ${url.pathname}.`);
      return response.status === 204 ? null : response.json();
    }
    async function all(uri) {
      const data = [];
      while (uri) { const page = await api(uri); data.push(...page.data); uri = page.paging?.next; }
      return data;
    }
    const account = await api('/me?fields=uri');
    if (state.account && state.account !== account.uri) throw new Error('Token pertence a outra conta Vimeo.');
    state.account = account.uri;
    save();
    async function folder(folderPath) {
      let parent = null, key = '';
      for (const name of folderPath.split('/')) {
        key = key ? `${key}/${name}` : name;
        if (state.folders[key]) { parent = state.folders[key]; continue; }
        const entries = await all(parent ? `${parent}/items?type=folder&per_page=100` : `${account.uri}/projects?per_page=100`);
        const candidates = entries.map(x => x.folder || x).filter(x => x.name === name && (!x.parent_folder?.uri || x.parent_folder.uri === parent));
        if (candidates.length > 1) throw new Error(`Pastas duplicadas: ${key}`);
        const found = candidates[0] || await api(`${account.uri}/projects`, 'POST', { name, ...(parent ? { parent_folder_uri: parent } : {}) });
        if (!/^\/users\/\d+\/projects\/\d+$/.test(found.uri || '')) throw new Error('Resposta de pasta inválida.');
        parent = found.uri;
        state.folders[key] = parent;
        save();
      }
      return parent;
    }
    let attempted = 0;
    let failures = 0;
    for (const [index, item] of state.items.entries()) {
      if (args.upload && item.status === 'ready') continue;
      if (attempted >= limit) break;
      if (args['status-only'] && !item.vimeoId) continue;
      attempted++;
      console.log(`\n[${index + 1}/${state.items.length}] ${item.match.title || path.basename(item.relative)} → ${item.folder}`);
      try {
        if (args.upload) {
          if (!item.vimeoId) {
            // A lost POST response must be reconciled manually, never blindly retried.
            if (item.status === 'creating') throw new Error('Criação anterior inconclusiva. Confira o Vimeo e reconcilie state.json antes de repetir.');
            const folderUri = await folder(item.folder);
            item.status = 'creating'; save();
            const created = await api('/me/videos', 'POST', { name: item.match.title || path.basename(item.relative), description: item.match.description || '', folder_uri: folderUri, privacy: { view: 'disable' }, upload: { approach: 'tus', size: item.size } });
            if (!/^\/videos\/\d+$/.test(created.uri || '') || !created.upload?.upload_link) throw new Error('Resposta de criação inválida; revise o Vimeo antes de repetir.');
            item.vimeoId = created.uri.split('/').pop();
            item.uploadUrl = created.upload.upload_link;
            item.status = 'uploading'; save();
          }
          if (item.status === 'uploading') {
            const uploadUrl = new URL(item.uploadUrl);
            if (uploadUrl.protocol !== 'https:' || !(uploadUrl.hostname === 'vimeo.com' || uploadUrl.hostname.endsWith('.vimeo.com'))) throw new Error('Host TUS inválido.');
            const stream = fs.createReadStream(path.join(source, item.relative));
            let lastPrint = 0;
            try {
              await new Promise((resolve, reject) => {
                const upload = new Upload(stream, { uploadUrl: item.uploadUrl, uploadSize: item.size, chunkSize: 5 * 1024 * 1024, retryDelays: [0, 1000, 3000, 5000],
                  onProgress(sent, total) {
                    if (Date.now() - lastPrint < 250 && sent !== total) return;
                    lastPrint = Date.now();
                    const percent = Math.min(100, sent / total * 100);
                    const filled = Math.round(percent / 4);
                    const line = `[${'#'.repeat(filled)}${'-'.repeat(25 - filled)}] ${percent.toFixed(1)}% ${(sent / 1048576).toFixed(1)}/${(total / 1048576).toFixed(1)} MiB`;
                    if (process.stdout.isTTY) process.stdout.write(`\r${line}`);
                    else if (sent === total || Date.now() - (item.lastLog || 0) > 5000) { console.log(line); item.lastLog = Date.now(); }
                  }, onSuccess: resolve, onError: () => reject(new Error('Falha no envio TUS. Execute novamente para retomar.')),
                });
                upload.start();
              });
            } finally { stream.destroy(); }
            console.log(); item.status = 'processing'; save();
          }
        }
        const remote = await api(`/videos/${item.vimeoId}?fields=transcode.status,status`);
        item.transcodeStatus = remote.transcode?.status;
        if (remote.transcode?.status === 'complete') item.status = 'ready';
        else if (remote.transcode?.status === 'error') item.status = 'processing-error';
        delete item.error;
        save();
        console.log(`Vimeo ${item.vimeoId}: ${item.status}`);
      } catch (error) {
        failures++; item.error = error.message; save(); console.error(item.error);
        if (item.status === 'creating') break;
      }
    }
    console.log(`\nRelatórios: ${output}\nProntos: ${state.items.filter(x => x.status === 'ready').length}/${state.items.length}; elegíveis para futuro UPDATE de vimeo: ${eligibleUpdates(state.items).length}.\nNenhuma alteração no banco. Use --status-only para conferir o processamento pendente.`);
    if (failures) process.exitCode = 1;
  } finally { fs.closeSync(lock); fs.unlinkSync(lockPath); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(`Falha: ${error.code || error.message}`); process.exitCode = 1; });
}
