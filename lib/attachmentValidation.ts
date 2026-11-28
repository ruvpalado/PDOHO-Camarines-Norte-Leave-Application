export const ATTACHMENT_REQUIRED_ERROR = 'A supporting document is required.';
export const ATTACHMENT_NAME_ERROR = "The attached file's name must include the applicant's First Name and Last Name.";

export function normalizeForMatch(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function filenameMatchesApplicant(filename: string, firstName: string, lastName: string): boolean {
  const base = normalizeForMatch(filename.replace(/\.[^./\\]+$/, ''));
  const first = normalizeForMatch(firstName);
  const last = normalizeForMatch(lastName);
  if (!first || !last) return false;
  return base.includes(first) && base.includes(last);
}

const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export function attachmentValidationError(input: {
  fileName?: unknown;
  dataUrl?: unknown;
  firstName: string;
  lastName: string;
}): string | null {
  const fileName = typeof input.fileName === 'string' ? input.fileName : null;
  const dataUrl = typeof input.dataUrl === 'string' ? input.dataUrl : null;
  if (!dataUrl || !fileName) return ATTACHMENT_REQUIRED_ERROR;
  if (!/^data:[^;]+;base64,.+/.test(dataUrl)) {
    return 'Attached file could not be read. Please try re-attaching it.';
  }
  const mime = /^data:([^;]+);base64/.exec(dataUrl)?.[1];
  if (!mime || !ALLOWED_ATTACHMENT_MIME_TYPES.includes(mime)) {
    return 'Attached file type is not allowed. Allowed types: PDF, JPG, PNG, DOC, DOCX.';
  }
  if (!filenameMatchesApplicant(fileName, input.firstName, input.lastName)) {
    return ATTACHMENT_NAME_ERROR;
  }
  return null;
}
