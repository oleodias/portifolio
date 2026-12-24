// WhatsApp: um lugar só para o número e para as mensagens.
import { $$ } from './util.js';

/** Com 55 e DDD, por exemplo '55 51 99999-9999'. Enquanto estiver vazio, o WhatsApp abre e a pessoa escolhe o contato. */
const NUMERO = '';

export const temNumero = !!NUMERO;
export const linkZap = (texto) => `https://wa.me/${NUMERO.replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`;

export const mensagem = (tarefa) =>
  tarefa ? `Oi, Leonardo! Vi o seu site. Hoje eu faço isto à mão: ${tarefa}. Dá para automatizar?` : 'Oi, Leonardo! Vi o seu site e quero tirar um trabalho manual do caminho.';

/** Sem número, o botão da capa desce até o contato, onde a mensagem é escrita. */
export function botoesZap() {
  if (!NUMERO) return;
  for (const a of $$('[data-zap=""]')) {
    a.href = linkZap(mensagem(''));
    a.target = '_blank';
    a.rel = 'noopener';
  }
}
