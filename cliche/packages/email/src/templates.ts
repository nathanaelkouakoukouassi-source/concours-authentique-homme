/**
 * Gabarits des emails transactionnels. Chaque gabarit produit une version
 * texte (toujours présente) et une version HTML sobre, compatible avec les
 * principaux clients de messagerie.
 */

export interface RenderedEmail {
  subject: string
  text: string
  html: string
}

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

function layout(input: { preheader: string; heading: string; paragraphs: string[]; action?: { label: string; url: string }; footnote?: string }): string {
  const paragraphs = input.paragraphs
    .map((paragraph) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#3d3a36">${escapeHtml(paragraph)}</p>`)
    .join('')
  const action = input.action
    ? `<p style="margin:28px 0"><a href="${escapeHtml(input.action.url)}" style="display:inline-block;background:#1c1a17;color:#ffffff;text-decoration:none;padding:13px 22px;border-radius:8px;font-weight:600;font-size:15px">${escapeHtml(input.action.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#77716a">Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br><span style="word-break:break-all;color:#3d3a36">${escapeHtml(input.action.url)}</span></p>`
    : ''
  const footnote = input.footnote
    ? `<p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#77716a">${escapeHtml(input.footnote)}</p>`
    : ''
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(input.heading)}</title></head>
<body style="margin:0;padding:0;background:#f4f1ec;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<span style="display:none;max-height:0;overflow:hidden">${escapeHtml(input.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ec;padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;padding:36px 32px">
<tr><td>
<p style="margin:0 0 28px;font-family:Georgia,'Times New Roman',serif;font-size:22px;letter-spacing:0.02em;color:#1c1a17">Cliché</p>
<h1 style="margin:0 0 18px;font-size:21px;line-height:1.3;color:#1c1a17">${escapeHtml(input.heading)}</h1>
${paragraphs}${action}${footnote}
</td></tr></table>
<p style="margin:18px 0 0;font-size:12px;color:#9a938a">Cliché — gestion, sélection et livraison photographique.</p>
</td></tr></table></body></html>`
}

function text(lines: (string | undefined)[]): string {
  return lines.filter((line): line is string => line !== undefined).join('\n\n') + '\n\n— Cliché\n'
}

export function verifyEmailTemplate(input: { firstName: string; url: string; expiresInHours: number }): RenderedEmail {
  const subject = 'Confirmez votre adresse email — Cliché'
  const intro = `Bonjour ${input.firstName},`
  const body = 'Merci d’avoir créé votre compte Cliché. Confirmez votre adresse email pour sécuriser votre compte et pouvoir partager vos galeries.'
  const expiry = `Ce lien est valable ${input.expiresInHours} heures. Si vous n’êtes pas à l’origine de cette inscription, ignorez simplement cet email.`
  return {
    subject,
    text: text([intro, body, `Confirmer mon adresse : ${input.url}`, expiry]),
    html: layout({
      preheader: 'Confirmez votre adresse email pour activer votre compte Cliché.',
      heading: 'Confirmez votre adresse email',
      paragraphs: [intro, body],
      action: { label: 'Confirmer mon adresse', url: input.url },
      footnote: expiry,
    }),
  }
}

export function passwordResetTemplate(input: { firstName: string; url: string; expiresInMinutes: number }): RenderedEmail {
  const subject = 'Réinitialisation de votre mot de passe — Cliché'
  const intro = `Bonjour ${input.firstName},`
  const body = 'Une demande de réinitialisation du mot de passe de votre compte Cliché a été reçue. Choisissez un nouveau mot de passe avec le lien ci-dessous.'
  const expiry = `Ce lien est valable ${input.expiresInMinutes} minutes et ne peut servir qu’une fois. Si vous n’avez rien demandé, ignorez cet email : votre mot de passe actuel reste inchangé.`
  return {
    subject,
    text: text([intro, body, `Choisir un nouveau mot de passe : ${input.url}`, expiry]),
    html: layout({
      preheader: 'Choisissez un nouveau mot de passe pour votre compte Cliché.',
      heading: 'Réinitialisez votre mot de passe',
      paragraphs: [intro, body],
      action: { label: 'Choisir un nouveau mot de passe', url: input.url },
      footnote: expiry,
    }),
  }
}

export function passwordChangedTemplate(input: { firstName: string; supportUrl: string }): RenderedEmail {
  const subject = 'Votre mot de passe a été modifié — Cliché'
  const intro = `Bonjour ${input.firstName},`
  const body = 'Le mot de passe de votre compte Cliché vient d’être modifié. Par sécurité, vos autres appareils ont été déconnectés.'
  const warning = 'Si vous n’êtes pas à l’origine de ce changement, réinitialisez immédiatement votre mot de passe.'
  return {
    subject,
    text: text([intro, body, warning, `Réinitialiser : ${input.supportUrl}`]),
    html: layout({
      preheader: 'Le mot de passe de votre compte Cliché a été modifié.',
      heading: 'Mot de passe modifié',
      paragraphs: [intro, body, warning],
      action: { label: 'Réinitialiser mon mot de passe', url: input.supportUrl },
    }),
  }
}
