[Português (Brasil)](README.pt-BR.md) | **English**

# Receiving photos through GitHub

This folder receives photos from another computer, without requiring an agent, a local clone, or processing on the source computer. Any later processing depends on an explicit request from the owner for the batch.

## Organization

Use one subfolder per journey and upload:

```text
imports/photos/
  <journey-id>/
    <batch-id>/
      foto-original.jpg
```

Use English identifiers without spaces, such as `finland-2026/batch-01`. The example only illustrates the organization; no batch is created automatically. Use a new identifier for each upload, without overwriting earlier files. Photos may be renamed before or after the upload to standardize their names while preserving their content.

## How to upload through the browser

1. On the source computer, organize copies of the photos in a `<journey-id>` folder with a `<batch-id>` subfolder. Keep your own backup copy.
2. Sign in to your account and open [`imports/photos/` on GitHub](https://github.com/higormflima/odisseiamundana/tree/main/imports/photos), on the `main` branch.
3. Select **Add file → Upload files** and drag the journey folder, preserving the batch structure.
4. Check the paths and files before confirming. Do not replace existing files.
5. Write a message such as `Recebe fotos de finland-2026, lote batch-01` and commit directly to `main`.
6. Notify the chat which folder received the files. A simple arrival notice does not authorize processing; explicitly indicate when you want analysis or preparation of the batch to begin.

The [browser upload](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) allows up to 100 files per upload and 25 MiB per file. If you need to split a batch across multiple uploads, keep the same folder and upload only the remaining files. Files above this limit require agreeing on another transfer method; do not convert them automatically.

## Rules for agents

- The presence of files in this folder, a commit, or a `git pull` does not authorize opening or analyzing the photos.
- Before authorization, if asked, limit yourself to confirming receipt, names, file count, and file sizes, without interpreting images or extracting EXIF data.
- When the owner asks, rename the photos in the same folder according to the specified pattern, without requiring copies with the old names. Renaming does not authorize analyzing or processing images. Check for collisions before the operation and do not overwrite other files.
- Do not convert, compress, resize, generate thumbnails, create captions or metadata, run `gallery:process`, or integrate photos into the site without an explicit request for the batch.
- After processing is authorized, preserve the contents of the received files and save derivatives separately, according to the approved workflow for the task. This preservation does not prevent renaming requested by the owner.
- Do not overwrite or delete received files without explicit authorization, including after processing them.
- Do not add automations that process or publish this folder.

## Publishing and storage

This folder is not a gallery and is not copied to the site by the current workflow. Uploading to `main` triggers the usual validation and deployment workflows, but it does not process or publish these photos on pages.

The repository is public: received files are accessible through GitHub even if they do not appear on the site. This transfer is an authorized exception to the general recommendation to keep original photos outside Git.

Deleting a batch later does not remove its earlier versions from the history or recover the corresponding space in Git. Do not treat this folder as disposable temporary storage, and keep your own backup copy of the originals.
