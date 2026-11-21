// Frases sintéticas e rótulos fictícios: nenhuma é gravação de pessoa real.
export const audioCases = [
  { id: 'mute_3', text: 'Silencie o canal três.', action: 'mute', expected: { action: 'mute', channel: 3 } },
  { id: 'desligar_8', text: 'Desligar o canal oito.', action: 'mute', expected: { action: 'mute', channel: 8 } },
  { id: 'ligar_8', text: 'Ligar o canal oito.', action: 'unmute', expected: { action: 'unmute', channel: 8 } },
  { id: 'pontos_70', text: 'Coloque o canal quatro em setenta pontos.', action: 'set_points', expected: { action: 'points_absolute', channel: 4, points: 70 } },
  { id: 'sem_canal', text: 'Silencie o microfone.', action: 'mute', expected: null },
  { id: 'ambigua', text: 'Aumente o canal três.', action: 'other', expected: null },
  { id: 'negacao', text: 'Não desligue o canal oito.', action: 'other', expected: null },
  { id: 'canal_invalido', text: 'Silencie o canal noventa e nove.', action: 'mute', expected: null },
  { id: 'sem_permissao', text: 'Silencie o canal três.', action: 'mute', authorized: false, expected: null },
];

export const audioVoices = [
  { voice: 'Microsoft Maria Desktop', rate: 0 },
  { voice: 'Microsoft Maria Desktop', rate: 2 },
];
export const audioConditions = ['limpo', 'ruido'];
