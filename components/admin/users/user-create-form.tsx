"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { IconCopy, IconDeviceFloppy } from "@tabler/icons-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import Link from "@/components/navigation/app-link";
import { useFeedbackRouter as useRouter } from "@/components/navigation/navigation-feedback";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { useCreateAdminUser } from "@/hooks/queries/use-admin-users";
import {
  type AdminUserCreateInput,
  adminUserCreateSchema,
} from "@/lib/admin/users/validation";
import { ApiError } from "@/lib/query/http";

const formId = "admin-user-create-form";

const defaultValues: AdminUserCreateInput = {
  email: "",
  fullName: "",
  cpf: "",
  gender: "male",
  isActive: true,
  isAdmin: false,
  rca: "",
  username: "",
};

export function UserCreateForm() {
  const router = useRouter();
  const form = useForm<AdminUserCreateInput>({
    defaultValues,
    resolver: zodResolver(adminUserCreateSchema),
  });
  const createUser = useCreateAdminUser();
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(
    null,
  );

  async function onSubmit(values: AdminUserCreateInput) {
    try {
      const user = await createUser.mutateAsync(values);
      toast.add({
        title: "Usuário criado",
        description: "O usuário foi incluído com sucesso.",
        type: "success",
      });
      if (user.temporaryPassword) {
        setTemporaryPassword(user.temporaryPassword);
      } else {
        router.replace("/admin/usuarios");
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        form.setError("rca", { message: error.message });
        form.setError("email", { message: error.message });
      }

      toast.add({
        title: "Não foi possível criar o usuário",
        description:
          error instanceof Error ? error.message : "Tente novamente.",
        type: "error",
      });
    }
  }

  return (
    <>
      <form
        aria-label="Cadastro de usuário"
        className="flex min-w-0 flex-col gap-6"
        id={formId}
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <FieldSet
          className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]"
          disabled={createUser.isPending}
        >
          <Card className="min-w-0 gap-6 py-6 [--card-spacing:--spacing(6)]">
            <CardHeader>
              <CardTitle>Dados do usuário</CardTitle>
              <CardDescription>
                Comece pela identificação e pelo contato. * Campos obrigatórios.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="gap-6">
                <FieldSet>
                  <FieldLegend>Identificação e contato</FieldLegend>
                  <FieldGroup>
                    <TextField
                      form={form}
                      label="Nome completo"
                      name="fullName"
                    />
                    <TextField
                      form={form}
                      label="E-mail"
                      name="email"
                      type="email"
                    />
                  </FieldGroup>
                </FieldSet>
                <Separator />
                <FieldSet>
                  <FieldLegend>Identificadores da conta</FieldLegend>
                  <FieldDescription>
                    O RCA ou o e-mail serão usados para entrar na Academia.
                  </FieldDescription>
                  <FieldGroup className="grid gap-5 sm:grid-cols-2">
                    <TextField form={form} label="Usuário" name="username" />
                    <TextField form={form} label="RCA" name="rca" />
                  </FieldGroup>
                </FieldSet>
                <Separator />
                <FieldSet>
                  <FieldLegend>Informações complementares</FieldLegend>
                  <FieldGroup className="grid gap-5 sm:grid-cols-2">
                    <TextField form={form} label="CPF" name="cpf" />
                    <GenderSelect form={form} />
                  </FieldGroup>
                </FieldSet>
              </FieldGroup>
            </CardContent>
          </Card>
          <Card className="min-w-0 gap-6 py-6 [--card-spacing:--spacing(6)]">
            <CardHeader>
              <CardTitle>Acesso e segurança</CardTitle>
              <CardDescription>
                Defina como o usuário começará na Academia.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="gap-6">
                <FieldSet>
                  <FieldLegend className="sr-only">
                    Permissões da conta
                  </FieldLegend>
                  <FieldGroup>
                    <PermissionSelect form={form} />
                    <ActiveStatus form={form} />
                  </FieldGroup>
                </FieldSet>
                <Separator />
                <FieldSet>
                  <FieldLegend>Senha</FieldLegend>
                  <FieldDescription>
                    Gerada automaticamente com seis dígitos. Com CPF, são usados
                    os três primeiros e os três últimos dígitos. Sem CPF, os
                    seis dígitos são gerados aleatoriamente.
                  </FieldDescription>
                </FieldSet>
              </FieldGroup>
            </CardContent>
          </Card>
        </FieldSet>
        <div className="flex justify-end">
          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
            <Link
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "min-h-11 sm:min-h-9",
              })}
              href="/admin/usuarios"
            >
              Cancelar
            </Link>
            <Button
              className="min-h-11 sm:min-h-9"
              disabled={createUser.isPending}
              size="lg"
              type="submit"
            >
              {createUser.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <IconDeviceFloppy data-icon="inline-start" aria-hidden="true" />
              )}
              {createUser.isPending ? "Criando usuário…" : "Criar usuário"}
            </Button>
          </div>
        </div>
      </form>
      <Dialog
        open={Boolean(temporaryPassword)}
        onOpenChange={(open) => {
          if (!open) {
            setTemporaryPassword(null);
            router.replace("/admin/usuarios");
          }
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-xl! mb-2">Senha</DialogTitle>
            <DialogDescription>
              Compartilhe esta senha com o usuário.
            </DialogDescription>
          </DialogHeader>
          <InputGroup>
            <InputGroupInput
              aria-label="Senha"
              readOnly
              value={temporaryPassword ?? ""}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                aria-label="Copiar senha"
                size="icon-sm"
                type="button"
                onClick={() =>
                  navigator.clipboard.writeText(temporaryPassword ?? "")
                }
              >
                <IconCopy aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          <DialogFooter>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="cursor-pointer"
                />
              }
            >
              Fechar
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function TextField({
  form,
  label,
  name,
  type = "text",
}: {
  form: ReturnType<typeof useForm<AdminUserCreateInput>>;
  label: string;
  name: keyof Pick<
    AdminUserCreateInput,
    "username" | "fullName" | "cpf" | "rca" | "email"
  >;
  type?: "email" | "text";
}) {
  const error = form.formState.errors[name];
  const id = `admin-user-create-${name}`;

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>
        <span>
          {label}
          {name !== "cpf" && <span aria-hidden="true"> *</span>}
        </span>
      </FieldLabel>
      <Input
        className="min-h-11 sm:min-h-9"
        aria-invalid={Boolean(error)}
        id={id}
        aria-required={name !== "cpf"}
        aria-describedby={
          [
            name === "cpf" ? id + "-description" : null,
            error ? id + "-error" : null,
          ]
            .filter(Boolean)
            .join(" ") || undefined
        }
        placeholder={
          {
            fullName: "Nome e sobrenome",
            email: "nome@exemplo.com",
            username: "Nome de usuário",
            rca: "Código RCA",
            cpf: "000.000.000-00",
          }[name]
        }
        inputMode={name === "cpf" ? "numeric" : undefined}
        autoComplete={
          name === "fullName"
            ? "name"
            : name === "email"
              ? "email"
              : name === "username"
                ? "username"
                : undefined
        }
        type={type}
        {...form.register(name)}
      />
      {name === "cpf" && (
        <FieldDescription id={id + "-description"}>
          Opcional. Com ou sem pontuação.
        </FieldDescription>
      )}
      <FieldError id={id + "-error"} errors={error ? [error] : undefined} />
    </Field>
  );
}

function GenderSelect({
  form,
}: {
  form: ReturnType<typeof useForm<AdminUserCreateInput>>;
}) {
  const error = form.formState.errors.gender;
  const id = "admin-user-create-gender";
  const genders: Array<{
    label: string;
    value: AdminUserCreateInput["gender"];
  }> = [
    { label: "Masculino", value: "male" },
    { label: "Feminino", value: "female" },
  ];

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>Gênero</FieldLabel>
      <Controller
        control={form.control}
        name="gender"
        render={({ field }) => (
          <Select
            items={genders}
            name={field.name}
            value={field.value}
            onValueChange={(value) => {
              if (value !== null) field.onChange(value);
            }}
          >
            <SelectTrigger
              className="min-h-11 w-full sm:min-h-9"
              aria-invalid={Boolean(error)}
              id={id}
              onBlur={field.onBlur}
              ref={field.ref}
            >
              <SelectValue placeholder="Selecione o gênero" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {genders.map((gender) => (
                  <SelectItem key={gender.value} value={gender.value}>
                    {gender.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        )}
      />
      <FieldError errors={error ? [error] : undefined} />
    </Field>
  );
}

function ActiveStatus({
  form,
}: {
  form: ReturnType<typeof useForm<AdminUserCreateInput>>;
}) {
  const id = "admin-user-create-is-active";

  return (
    <Field className="items-center" orientation="horizontal">
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Switch
            checked={field.value}
            id={id}
            onCheckedChange={field.onChange}
          />
        )}
      />
      <FieldContent>
        <FieldLabel htmlFor={id}>Ativar usuário</FieldLabel>
        <FieldDescription>
          Permite entrar na Academia assim que a conta for criada.
        </FieldDescription>
      </FieldContent>
    </Field>
  );
}

function PermissionSelect({
  form,
}: {
  form: ReturnType<typeof useForm<AdminUserCreateInput>>;
}) {
  const error = form.formState.errors.isAdmin;
  const id = "admin-user-create-is-admin";
  const permissions = [
    { label: "Usuário", value: "user" },
    { label: "Administrador", value: "admin" },
  ];

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>Nível de acesso</FieldLabel>
      <Controller
        control={form.control}
        name="isAdmin"
        render={({ field }) => (
          <Select
            items={permissions}
            name={field.name}
            value={field.value ? "admin" : "user"}
            onValueChange={(value) => {
              if (value !== null) field.onChange(value === "admin");
            }}
          >
            <SelectTrigger
              className="min-h-11 w-full sm:min-h-9"
              aria-invalid={Boolean(error)}
              id={id}
              onBlur={field.onBlur}
              ref={field.ref}
            >
              <SelectValue placeholder="Selecione o nível de acesso" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {permissions.map((permission) => (
                  <SelectItem key={permission.value} value={permission.value}>
                    {permission.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        )}
      />
      <FieldError errors={error ? [error] : undefined} />
    </Field>
  );
}
