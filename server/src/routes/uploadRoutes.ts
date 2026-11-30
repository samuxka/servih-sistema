import { Router, Request, Response } from 'express';
import fs from 'fs';
import { upload } from '../middlewares/upload';
import { authMiddleware } from '../middlewares/auth';
import { cloudinary, isCloudinaryConfigured } from '../lib/cloudinary';

export const uploadRoutes = Router();

uploadRoutes.use(authMiddleware);

uploadRoutes.post('/', upload.any(), async (req: Request, res: Response) => {
  try {
    const files = (req.files as Express.Multer.File[]) || [];
    const singleFile = req.file;

    const allFiles = files.length > 0 ? files : (singleFile ? [singleFile] : []);

    if (allFiles.length === 0) {
      return res.status(400).json({ error: 'Nenhum arquivo de imagem foi enviado' });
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
