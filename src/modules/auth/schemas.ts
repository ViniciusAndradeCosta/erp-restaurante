import { z } from "zod";
import { SENHA_MIN } from "./regras";

// Normaliza antes de validar: o formato do z.email() roda antes de um .trim() encadeado nele.
const email = z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido"));
const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const loginSchema = z.object({
  email,
  senha: z.string().min(1, "Informe sua senha"),
  lembrar: checkbox,
});

export const cadastroSchema = z.object({
  restaurante: z.string().trim().min(2, "Informe o nome do restaurante"),
  nome: z.string().trim().min(2, "Informe seu nome"),
  email,
  senha: z.string().min(SENHA_MIN, `A senha precisa ter pelo menos ${SENHA_MIN} caracteres`),
});

export const recuperarSchema = z.object({ email });

export const redefinirSchema = z
  .object({
    token: z.string().min(20, "Link inválido"),
    senha: z.string().min(SENHA_MIN, `A senha precisa ter pelo menos ${SENHA_MIN} caracteres`),
    confirmacao: z.string(),
  })
  .refine((d) => d.senha === d.confirmacao, { error: "As senhas não conferem", path: ["confirmacao"] });
