import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({base:'./',build:{target:['safari15','ios15'],cssTarget:'safari15',assetsInlineLimit:0,rolldownOptions:{input:{city:resolve(process.cwd(),'index.html'),flight:resolve(process.cwd(),'flytest.html')}}}});
