import { z } from "zod";

export const MAX_FILE_SIZE = 2 * 1024 * 1024;

export const csvFileSchema = z
  .custom<File>((value) => typeof File !== "undefined" && value instanceof File, "Escolha um arquivo CSV.")
  .refine((file) => /\.csv$/i.test(file.name), "O arquivo precisa ter a extensão .csv.")
  .refine((file) => file.size > 0, "O arquivo está vazio.")
  .refine((file) => file.size <= MAX_FILE_SIZE, "O arquivo passa do limite de 2 MB.");
