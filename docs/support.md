[English](support.md) | [Português (Brasil)](support.pt-BR.md)

# Voluntary contributions

The Electrical Planner displays the **"Gostou da ferramenta? Apoie o projeto"** block at the report stage. The electrical course home page shows the same block at the end, with its own title and text. Configuration is in `src/lib/support.ts`, and the block is in `src/components/solar/SolarSupport.astro`. Each channel appears only when it is active and complete; when no channels are configured, the block is not rendered.

## Pix

- Use only a **random Pix key** (UUID format, created in the banking app). CPF, email, or phone-number keys would expose personal data on a public page; validation rejects those formats.
- Fill in `pix.key` and `pix.recipientNamePt` (the name the donor sees in the banking app for verification).
- QR Code: `public/media/support/pix-qr.png` was cropped from the QR code generated in the Nubank app, converted to dark modules on a white background with a quiet zone, and verified by automatic reading (OpenCV). It is a static Pix code with no amount set.
- `pix.copyPasteCode` stores the "Pix copia e cola" code decoded from this QR code. The **Copiar código Pix** button copies that code; without it, the key is copied. Validation requires the code to be a BR Code for the same key.
- `pix.paymentUrl` stores the Nubank payment-request link, displayed as **Abrir página de pagamento**.
- If the key changes, generate a new QR code in the banking app and update all four fields together.

## GitHub Sponsors

The personal account `higormflima` was registered on 27/11/2026 and is awaiting GitHub approval. GitHub requirements: two-factor authentication, a sponsorship profile, tier amounts, a bank account in the country of residence through Stripe Connect, and a W-8BEN tax form. Donations from personal accounts have no GitHub fee; donors need a GitHub account.

To activate it after approval:

1. Verify that `https://github.com/sponsors/higormflima` opens the profile with the published tiers.
2. In `src/lib/support.ts`, change `githubSponsors.enabled` to `true`.
3. Create `.github/FUNDING.yml` with `github: higormflima` to display the **Sponsor** button in the repository.
4. Update the `configuração publicada é válida, exibe o Pix e mantém o GitHub Sponsors desligado até a aprovação` test in `tests/support.test.mjs`, which currently verifies that the channel is disabled.
5. Run `pnpm.cmd test` and `pnpm.cmd build` before publishing.
