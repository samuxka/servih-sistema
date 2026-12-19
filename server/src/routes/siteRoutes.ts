import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { siteDefaults } from '../data/siteDefaults';
import { authMiddleware, requireAdmin } from '../middlewares/auth';

export const siteRoutes = Router();
const id = 'landing';


async function readSettings() {
  const settings = await prisma.siteSettings.findUnique({ where: { id } });
  if (!settings) return siteDefaults;
  return { slides: settings.slides, faqs: settings.faqs ?? [], stats: settings.stats ?? [], aboutPt: settings.aboutPt, aboutEn: settings.aboutEn };
}

siteRoutes.get('/public', async (_req, res) => {
  try {
    res.json(await readSettings());
  } catch (error) {
    console.error('Erro ao carregar site:', error);
    res.status(500).json({ error: 'Não foi possível carregar o site' });
  }
});

siteRoutes.use(authMiddleware, requireAdmin);
siteRoutes.get('/', async (_req, res) => {
  try { res.json(await readSettings()); }
  catch { res.status(500).json({ error: 'Não foi possível carregar as configurações' }); }
});

siteRoutes.put('/', async (req, res) => {
  const { slides, faqs, stats, aboutPt, aboutEn } = req.body ?? {};
  const validText = (value: unknown) => typeof value === 'string' && value.length <= 2000;
  const validImage = (value: unknown) => typeof value === 'string' && value.length <= 2048 &&
    (/^https?:\/\//i.test(value) || /^\/uploads\/[\w.-]+$/.test(value));
  if (!Array.isArray(slides) || slides.length > 12 || !slides.every(s =>
    s && validImage(s.image) && ['titlePt', 'titleEn', 'descriptionPt', 'descriptionEn'].every(k => validText(s[k]))) ||
    !Array.isArray(faqs) || faqs.length > 30 || !faqs.every(f =>
      f && ['qPt', 'qEn', 'aPt', 'aEn'].every(k => validText(f[k]))) ||
    !Array.isArray(stats) || stats.length > 12 || !stats.every(s => s &&
      Number.isInteger(s.target) && s.target >= 0 && s.target <= 1000000000 &&
      ['suffix', 'labelPt', 'labelEn'].every(k => validText(s[k]))) ||
    !validText(aboutPt) || !validText(aboutEn)) {
    res.status(400).json({ error: 'Confira os textos e as imagens dos slides' });
    return;
  }
  const cleanSlides = slides.map(({ image, titlePt, titleEn, descriptionPt, descriptionEn }) =>
    ({ image, titlePt, titleEn, descriptionPt, descriptionEn }));
  try {
    const cleanFaqs = faqs.map(({ qPt, qEn, aPt, aEn }, id) => ({ id, qPt, qEn, aPt, aEn }));
    const cleanStats = stats.map(({ target, suffix, labelPt, labelEn }) => ({ target, suffix, labelPt, labelEn }));
    const data = { slides: cleanSlides, faqs: cleanFaqs, stats: cleanStats, aboutPt, aboutEn };
    await prisma.siteSettings.upsert({ where: { id }, create: { id, ...data }, update: data });
    res.json(data);
  } catch (error) {
    console.error('Erro ao salvar site:', error);
    res.status(500).json({ error: 'Não foi possível salvar as configurações' });
  }
});
