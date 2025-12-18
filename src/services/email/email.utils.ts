import * as fs from 'fs';
import * as path from 'path';
import * as Handlebars from 'handlebars';

export function loadEmailTemplate(
  templateName: string,
  placeholders: Record<string, any>,
): string {
  const filename = `${templateName}.html`;

  const candidates = [
    path.join(__dirname, 'templates', filename),
    path.join(
      process.cwd(),
      'dist',
      'services',
      'email',
      'templates',
      filename,
    ),
    path.join(process.cwd(), 'src', 'services', 'email', 'templates', filename),
  ];

  let filePath: string | undefined;
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      filePath = p;
      break;
    }
  }

  if (!filePath) {
    throw new Error(
      `Email template not found. Tried: ${candidates.join(', ')}`,
    );
  }

  const templateSource = fs.readFileSync(filePath, 'utf-8');
  const template = Handlebars.compile(templateSource);
  return template(placeholders);
}
