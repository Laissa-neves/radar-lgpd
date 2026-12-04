import multer from 'multer';
import { Db } from '../db';

export interface Context {
  db: Db;
  demoUser: string;
  hashSalt: string;
}

export const MAX_TEXT_LENGTH = 100_000;
export const MAX_FILE_SIZE = 2 * 1024 * 1024;

// o arquivo fica só em memória durante a requisição e não é gravado em disco
export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_SIZE, files: 1 } });
