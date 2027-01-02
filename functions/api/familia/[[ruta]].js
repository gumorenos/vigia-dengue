import { atender } from '../../../servidor/familia.mjs';

export const onRequest = ({ request, env }) => atender(request, env);
