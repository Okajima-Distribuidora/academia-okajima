interface UserNameFields {
  first_name: string;
  last_name: string;
  username: string;
}

function validName(value: string): string {
  const name = value.trim().replace(/\s+/g, " ");
  return /\p{L}/u.test(name) && /^[\p{L}\p{M}\s.'’\-]+$/u.test(name)
    ? name
    : "";
}

/** Legacy accounts may store their RCA in any of the name fields. */
export function getAdminUserDisplayName(user: UserNameFields): string {
  const firstName = validName(user.first_name);
  const lastName = validName(user.last_name);
  const name = [firstName, lastName].filter(Boolean).join(" ");
  return name || validName(user.username) || "Nome não informado";
}

/** Match full names across separate fields, keeping RCA codes as strings. */
export function getAdminUsersSearchWhere(search: string) {
  const terms = search.trim().slice(0, 120).split(/\s+/).filter(Boolean);
  if (!terms.length) return undefined;

  return {
    AND: terms.map((term) => ({
      OR: [
        { first_name: { contains: term } },
        { last_name: { contains: term } },
        { username: { contains: term } },
        { codigorca: { contains: term } },
      ],
    })),
  };
}
