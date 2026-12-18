import { defineConfig } from 'astro/config';
export default defineConfig({ output:'static', base:process.env.PAEA_BASE || '/paea-les-lieux-et-le-temps/' });
