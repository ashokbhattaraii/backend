export interface FastifyMultipartFile {
  fieldname: string;
  filename: string;
  encoding: string;
  mimetype: string;
  file: NodeJS.ReadableStream & { truncated?: boolean };
  fields: Record<string, unknown>;
  _bufIndex?: number;
  value?: unknown;
}
