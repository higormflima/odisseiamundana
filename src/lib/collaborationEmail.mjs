import { getDictionary } from '../i18n/ui.ts';

export const MAX_MAILTO_LENGTH = 1800;

/**
 * @param {{ name: string, company: string, email: string, website?: string, type?: string, destination?: string, proposal: string }} fields
 * @param {import('../i18n/config.ts').Lang} [lang]
 */
export function buildCollaborationEmail(fields, lang = 'pt') {
  const { emailSubject, emailLabels: label } = getDictionary(lang).contactForm;
  const lines = [
    `${label.name}: ${fields.name}`,
    `${label.company}: ${fields.company}`,
    `${label.email}: ${fields.email}`,
    `${label.website}: ${fields.website || label.notInformed}`,
    `${label.type}: ${fields.type || label.notInformed}`,
    `${label.destination}: ${fields.destination || label.notInformed}`,
    '',
    `${label.proposal}:`,
    fields.proposal,
  ];
  return `mailto:contato@odisseiamundana.com?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(lines.join('\r\n'))}`;
}
