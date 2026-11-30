import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { auth } from '@/auth';
// @ts-expect-error nspell ships untyped CJS/ESM module
import nspell from 'nspell';

const RequestSchema = z.object({
  words: z.array(z.string().min(1).max(64)).max(300),
});

const ECE_TECHNICAL_WHITELIST = [
  'lorawan',
  'simulink',
  'verilog',
  'systemverilog',
  'vhdl',
  'matlab',
  'tensorflow',
  'pytorch',
  'arduino',
  'esp32',
  'stm32',
  'microcontroller',
  'microcontrollers',
  'photodiode',
  'photodiodes',
  'opamp',
  'mosfet',
  'mosfets',
  'cmos',
  'finfet',
  'memristor',
  'memristors',
  'graphene',
  'perovskite',
  'nanowire',
  'nanowires',
  'nanotube',
  'nanotubes',
  'lidar',
  'radar',
  'sonar',
  'zigbee',
  'bluetooth',
  'wifi',
  'wimax',
  'ofdm',
  'mimo',
  'beamforming',
  'backscatter',
  'piezoelectric',
  'thermoelectric',
  'photovoltaic',
  'telemedicine',
  'wearable',
  'wearables',
  'blockchain',
  'edgeai',
  'tinyml',
  'devops',
  'kubernetes',
  'docker',
  'nextjs',
  'prisma',
  'supabase',
  'postgresql',
  'hackathon',
  'deliverables',
  'capstone',
  'subsystems',
  'transceiver',
  'transceivers',
  'demodulator',
  'quantization',
  'pipelining',
  'waveguide',
  'waveguides',
  'metasurface',
  'metasurfaces',
  'metamaterial',
  'metamaterials',
  'spintronics',
  'neuromorphic',
  'bioinformatics',
  'telemetry',
  'dataset',
  'datasets',
  'microgrid',
  'microgrids',
  'microstrip',
  'patch',
  'multiband',
  'wideband',
  'ultrawideband',
  'cybersecurity',
  'cryptography',
  'steganography',
  'biometric',
  'biometrics',
  'electrocardiogram',
  'electroencephalogram',
  'photoplethysmography',
  'smartwatch',
  'quadcopter',
  'unmanned',
  'autonomous',
  'accelerometer',
  'gyroscope',
  'magnetometer',
  'multiplexer',
  'demultiplexer',
  'fpga',
  'asic',
  'vlsi',
  'iot',
  'iiot',
];

let cachedSpellChecker: {
  correct: (word: string) => boolean;
  suggest: (word: string) => string[];
  add: (word: string) => void;
} | null = null;

function getSpellChecker() {
  if (cachedSpellChecker) return cachedSpellChecker;

  const dictDir = path.join(process.cwd(), 'node_modules', 'dictionary-en');
  const aff = fs.readFileSync(path.join(dictDir, 'index.aff'));
  const dic = fs.readFileSync(path.join(dictDir, 'index.dic'));
  const spell = nspell(aff, dic);

  for (const term of ECE_TECHNICAL_WHITELIST) {
    spell.add(term);
  }

  cachedSpellChecker = spell;
  return spell;
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid word list' }, { status: 400 });
    }

    const spell = getSpellChecker();
    const misspelled: Record<string, string | null> = {};

    for (const rawWord of parsed.data.words) {
      const word = rawWord.trim();
      if (!word || word.length < 2) continue;
      // Skip ALL-CAPS acronyms (e.g. MIMO, FPGA, VLSI)
      if (word === word.toUpperCase()) continue;

      if (!spell.correct(word) && !spell.correct(word.toLowerCase())) {
        const suggestions = spell.suggest(word);
        const fallbackSuggestions =
          suggestions.length > 0 ? suggestions : spell.suggest(word.toLowerCase());
        misspelled[word] = fallbackSuggestions[0] ?? null;
      }
    }

    return NextResponse.json({ misspelled });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || 'Spellcheck failed' },
      { status: 500 }
    );
  }
}
