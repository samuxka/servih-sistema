import { PrismaClient } from '@prisma/client';
import { v2 as cloudinary } from 'cloudinary';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const prisma = new PrismaClient();
const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

async function migrate() {
  console.log('🚀 Iniciando migração de imagens locais para o Cloudinary...');
  console.log('📁 Pasta de uploads:', UPLOADS_DIR);

  try {
    const products = await prisma.product.findMany();
    console.log(`📦 Encontrados ${products.length} produtos no banco de dados.`);

    const cacheUrlMap = new Map<string, string>();

    for (const product of products) {
      console.log(`\n🔍 Verificando produto: "${product.name}" (${product.id})`);
      let updatedImageUrl = product.imageUrl;
      let updatedImages: string[] = [];

      const allImages = product.images && product.images.length > 0
        ? product.images
        : (product.imageUrl ? [product.imageUrl] : []);

      for (const imgPath of allImages) {
        if (!imgPath) continue;

        // Se já for uma URL do Cloudinary ou externa completa
        if (imgPath.startsWith('https://res.cloudinary.com')) {
          console.log(`  ✓ Já no Cloudinary: ${imgPath}`);
          updatedImages.push(imgPath);
          continue;
        }

        // Se já fizemos upload desta mesma imagem nesta execução
        if (cacheUrlMap.has(imgPath)) {
          const cached = cacheUrlMap.get(imgPath)!;
          console.log(`  ✓ Usando cache do upload anterior: ${cached}`);
          updatedImages.push(cached);
          continue;
        }

        // Extrai o nome do arquivo da URL relativa ou path
        const filename = path.basename(imgPath);
        const localFilePath = path.join(UPLOADS_DIR, filename);

        if (fs.existsSync(localFilePath)) {
          console.log(`  ⬆️ Fazendo upload do arquivo local: ${filename}...`);
          const uploadResult = await cloudinary.uploader.upload(localFilePath, {
            folder: 'servih/products',
            resource_type: 'image',
          });

          console.log(`  ✅ Upload concluído com sucesso: ${uploadResult.secure_url}`);
          cacheUrlMap.set(imgPath, uploadResult.secure_url);
          updatedImages.push(uploadResult.secure_url);
        } else {
          console.warn(`  ⚠️ Arquivo local não encontrado em ${localFilePath}. Mantendo referência original.`);
          updatedImages.push(imgPath);
        }
      }

      // Se havia imageUrl único
      if (updatedImages.length > 0) {
        updatedImageUrl = updatedImages[0];
      }

      // Atualiza o produto no MongoDB Atlas
      await prisma.product.update({
        where: { id: product.id },
        data: {
          imageUrl: updatedImageUrl,
          images: updatedImages,
        },
      });

      console.log(`💾 Produto "${product.name}" atualizado no banco de dados!`);
    }

    console.log('\n🎉 Todas as imagens foram migradas com sucesso para o Cloudinary!');
  } catch (err: any) {
    console.error('❌ Erro durante a migração:', err);
  } finally {
    await prisma.$disconnect();
  }
}

migrate();
