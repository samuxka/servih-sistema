import { Router, Request, Response } from 'express';
import fs from 'fs';
import { upload } from '../middlewares/upload';
import { authMiddleware, requireAdmin } from '../middlewares/auth';
import { cloudinary, isCloudinaryConfigured } from '../lib/cloudinary';

export const uploadRoutes = Router();

uploadRoutes.use(authMiddleware, requireAdmin);

function imageExtension(bytes: Buffer): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return '.jpg';
  if (bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return '.png';
  if (['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString())) return '.gif';
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return '.webp';
  return null;
}

uploadRoutes.post('/', upload.any(), async (req: Request, res: Response) => {
  try {
    const files = (req.files as Express.Multer.File[]) || [];
    const singleFile = req.file;

    const allFiles = files.length > 0 ? files : (singleFile ? [singleFile] : []);

    if (allFiles.length === 0) {
      return res.status(400).json({ error: 'Nenhum arquivo de imagem foi enviado' });
    }

    for (const file of allFiles) {
      const handle = await fs.promises.open(file.path, 'r');
      const header = Buffer.alloc(12);
      try { await handle.read(header, 0, 12, 0); } finally { await handle.close(); }
      const ext = imageExtension(header);
      if (!ext) {
        await Promise.all(allFiles.map((entry) => fs.promises.unlink(entry.path).catch(() => {})));
        return res.status(400).json({ error: 'Conteúdo de imagem inválido' });
      }
      const nextName = file.filename.replace(/\.tmp$/, ext);
      const nextPath = file.path.replace(/\.tmp$/, ext);
      await fs.promises.rename(file.path, nextPath);
      file.filename = nextName;
      file.path = nextPath;
    }

    const uploaded = await Promise.all(
      allFiles.map(async (file) => {
        if (isCloudinaryConfigured) {
          try {
            const uploadResult = await cloudinary.uploader.upload(file.path, {
              folder: 'servih/products',
              resource_type: 'image',
            });

            // Remove o arquivo temporário local após upload bem-sucedido
            try {
              await fs.promises.unlink(file.path);
            } catch (unlinkErr) {
              console.warn('Não foi possível remover arquivo temporário:', unlinkErr);
            }

            return {
              url: uploadResult.secure_url,
              filename: file.filename,
              size: uploadResult.bytes || file.size,
              mimetype: file.mimetype,
            };
          } catch (cloudErr) {
            console.error('Falha no upload para o Cloudinary, mantendo local:', cloudErr);
            return {
              url: `/uploads/${file.filename}`,
              filename: file.filename,
              size: file.size,
              mimetype: file.mimetype,
            };
          }
        }

        // Se o Cloudinary não estiver configurado, usa o armazenamento local
        return {
          url: `/uploads/${file.filename}`,
          filename: file.filename,
          size: file.size,
          mimetype: file.mimetype,
        };
      })
    );

    return res.status(201).json({
      url: uploaded[0].url,
      filename: uploaded[0].filename,
      images: uploaded.map((u) => u.url),
      files: uploaded,
    });
  } catch (error: any) {
    console.error('Erro no upload de foto:', error);
    return res.status(500).json({ error: error.message || 'Erro ao processar upload' });
  }
});
