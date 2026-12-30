import { recibir } from '../../../servidor/reportes.mjs';

export const onRequest = ({ request, env }) => recibir(request, env, Date.now());
