import { atender } from '../../servidor/consultorio.mjs';

export const onRequest = ({ request, env }) => atender(request, env);
