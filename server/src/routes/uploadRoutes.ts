import { Router, Request, Response } from 'express';
import { upload } from '../middlewares/upload';
import { authMiddleware } from '../middlewares/auth';

export const uploadRoutes = Router();

uploadRoutes.use(authMiddleware);

uploadRoutes.post('/', upload.array('images', 10), (req: Request, res: Response) => {
  try {
    const files = req.files as Express.Multer.File[];
    const singleFile = req.file;

    const allFiles = files && files.length > 0 ? files : (singleFile ? [singleFile] : []);

    if (allFiles.length === 0) {
      return res.status(400).json({ error: 'Nenhum arquivo de imagem foi enviado' });
    }

    const uploaded = allFiles.map((f) => ({
      url: `/uploads/${f.filename}`,
      filename: f.filename,
      size: f.size,
      mimetype: f.mimetype,
    }));

    return res.status(201).json({
      url: uploaded[0].url,
      images: uploaded.map((u) => u.url),
      files: uploaded,
    });
  } catch (error: any) {
    console.error('Erro no upload de foto:', error);
    return res.status(500).json({ error: error.message || 'Erro ao processar upload' });
  }
});
