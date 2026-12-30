import { resumen } from '../../../servidor/reportes.mjs';

export const onRequest = ({ request, env }) => resumen(request, env);
