export interface SpellIssue {
  word: string;
  suggestion: string;
  index: number;
  length: number;
}

/**
 * Common academic, engineering, and general English misspellings mapped to
 * their standard spellings. Preserves original casing when applying fixes.
 */
const COMMON_TYPOS: Record<string, string> = {
  abstruct: 'abstract',
  accomodate: 'accommodate',
  accurasy: 'accuracy',
  acheive: 'achieve',
  acknowlege: 'acknowledge',
  acros: 'across',
  actualy: 'actually',
  adress: 'address',
  algoritm: 'algorithm',
  algorithim: 'algorithm',
  algoritms: 'algorithms',
  allignment: 'alignment',
  amout: 'amount',
  analisys: 'analysis',
  analyis: 'analysis',
  anlysis: 'analysis',
  antena: 'antenna',
  antenas: 'antennas',
  aplication: 'application',
  applicaton: 'application',
  apparatuss: 'apparatus',
  approch: 'approach',
  aproximate: 'approximate',
  architechture: 'architecture',
  architecure: 'architecture',
  artifical: 'artificial',
  assesment: 'assessment',
  assignement: 'assignment',
  atempt: 'attempt',
  autometic: 'automatic',
  autometically: 'automatically',
  automaticaly: 'automatically',
  availabe: 'available',
  availble: 'available',
  bandwith: 'bandwidth',
  basicaly: 'basically',
  batery: 'battery',
  becuase: 'because',
  begining: 'beginning',
  beleive: 'believe',
  benifit: 'benefit',
  betwen: 'between',
  caluclate: 'calculate',
  calulate: 'calculate',
  capabilty: 'capability',
  catagory: 'category',
  challange: 'challenge',
  changable: 'changeable',
  charcteristic: 'characteristic',
  circut: 'circuit',
  circuts: 'circuits',
  clasification: 'classification',
  colect: 'collect',
  comitment: 'commitment',
  committe: 'committee',
  communcation: 'communication',
  comunication: 'communication',
  comparision: 'comparison',
  compatability: 'compatibility',
  completly: 'completely',
  componet: 'component',
  componets: 'components',
  computaion: 'computation',
  computor: 'computer',
  concetrate: 'concentrate',
  conculsion: 'conclusion',
  conditon: 'condition',
  configuartion: 'configuration',
  configuraton: 'configuration',
  connecton: 'connection',
  conseqence: 'consequence',
  consistant: 'consistent',
  continous: 'continuous',
  controler: 'controller',
  convienient: 'convenient',
  corelation: 'correlation',
  correspondance: 'correspondence',
  criterea: 'criteria',
  currenly: 'currently',
  databse: 'database',
  decison: 'decision',
  defination: 'definition',
  definately: 'definitely',
  delivarable: 'deliverable',
  deliverabels: 'deliverables',
  dependancy: 'dependency',
  depenedent: 'dependent',
  desciption: 'description',
  descripton: 'description',
  desgin: 'design',
  desing: 'design',
  detaction: 'detection',
  detecor: 'detector',
  develope: 'develop',
  developement: 'development',
  devlopment: 'development',
  devcie: 'device',
  diference: 'difference',
  diffrent: 'different',
  digitial: 'digital',
  dimention: 'dimension',
  discription: 'description',
  distibution: 'distribution',
  distributon: 'distribution',
  documnet: 'document',
  efficency: 'efficiency',
  effecient: 'efficient',
  efficent: 'efficient',
  elecronic: 'electronic',
  electical: 'electrical',
  embeded: 'embedded',
  embdedded: 'embedded',
  encrytion: 'encryption',
  energey: 'energy',
  engeneering: 'engineering',
  enginering: 'engineering',
  enhancment: 'enhancement',
  enviroment: 'environment',
  enviornment: 'environment',
  equpment: 'equipment',
  equvalent: 'equivalent',
  eror: 'error',
  establisment: 'establishment',
  estimaton: 'estimation',
  evaluaton: 'evaluation',
  evluation: 'evaluation',
  exampel: 'example',
  existance: 'existence',
  experement: 'experiment',
  experiemnt: 'experiment',
  explanaton: 'explanation',
  expreiment: 'experiment',
  extention: 'extension',
  feautre: 'feature',
  fedback: 'feedback',
  frequecy: 'frequency',
  freqency: 'frequency',
  fuction: 'function',
  funtion: 'function',
  functonality: 'functionality',
  genrate: 'generate',
  generaton: 'generation',
  goverment: 'government',
  guidence: 'guidance',
  hardwre: 'hardware',
  hardare: 'hardware',
  heirarchy: 'hierarchy',
  identfy: 'identify',
  identificaton: 'identification',
  imediate: 'immediate',
  impliment: 'implement',
  implimentation: 'implementation',
  implementaion: 'implementation',
  implemetation: 'implementation',
  improvment: 'improvement',
  includng: 'including',
  independant: 'independent',
  indication: 'indication',
  indusrty: 'industry',
  informaion: 'information',
  informaton: 'information',
  inital: 'initial',
  initally: 'initially',
  inovative: 'innovative',
  inputing: 'inputting',
  instalation: 'installation',
  inteface: 'interface',
  interferece: 'interference',
  interupt: 'interrupt',
  intoduction: 'introduction',
  introducton: 'introduction',
  knwoledge: 'knowledge',
  knowlege: 'knowledge',
  labrotory: 'laboratory',
  latancy: 'latency',
  lenth: 'length',
  libary: 'library',
  machne: 'machine',
  maintanance: 'maintenance',
  maintainance: 'maintenance',
  managment: 'management',
  managemnt: 'management',
  measurment: 'measurement',
  measuremnt: 'measurement',
  mechansim: 'mechanism',
  methodolgy: 'methodology',
  methodlogy: 'methodology',
  microcontroler: 'microcontroller',
  microprocesor: 'microprocessor',
  minmize: 'minimize',
  mismach: 'mismatch',
  modle: 'model',
  modelling: 'modeling',
  modulaton: 'modulation',
  moniter: 'monitor',
  monitering: 'monitoring',
  multple: 'multiple',
  neccessary: 'necessary',
  necesary: 'necessary',
  netwok: 'network',
  netwrok: 'network',
  notificaton: 'notification',
  objetive: 'objective',
  occurence: 'occurrence',
  occurrance: 'occurrence',
  operaton: 'operation',
  optamize: 'optimize',
  optimzation: 'optimization',
  optimizaton: 'optimization',
  orientaton: 'orientation',
  outout: 'output',
  outpt: 'output',
  paramter: 'parameter',
  paramters: 'parameters',
  particlar: 'particular',
  patern: 'pattern',
  performace: 'performance',
  perfomance: 'performance',
  perfromance: 'performance',
  permisson: 'permission',
  persistance: 'persistence',
  phsyical: 'physical',
  pipelining: 'pipelining',
  planing: 'planning',
  platfrom: 'platform',
  posible: 'possible',
  postion: 'position',
  potenital: 'potential',
  powerfull: 'powerful',
  preform: 'perform',
  predicton: 'prediction',
  preperation: 'preparation',
  presntation: 'presentation',
  prinicple: 'principle',
  probelm: 'problem',
  problme: 'problem',
  proccess: 'process',
  procesing: 'processing',
  proccessing: 'processing',
  producion: 'production',
  programing: 'programming',
  programe: 'program',
  projeect: 'project',
  projct: 'project',
  propogation: 'propagation',
  proposeal: 'proposal',
  protoype: 'prototype',
  prototpye: 'prototype',
  provid: 'provide',
  qualtiy: 'quality',
  quantiy: 'quantity',
  quesion: 'question',
  recieve: 'receive',
  reciever: 'receiver',
  reciving: 'receiving',
  recogniton: 'recognition',
  recomend: 'recommend',
  recommentation: 'recommendation',
  referance: 'reference',
  refrence: 'reference',
  regualtion: 'regulation',
  relevent: 'relevant',
  relyable: 'reliable',
  reliablity: 'reliability',
  represntation: 'representation',
  requried: 'required',
  requiremnt: 'requirement',
  requirment: 'requirement',
  resarch: 'research',
  reserach: 'research',
  resistence: 'resistance',
  resoluton: 'resolution',
  resouce: 'resource',
  responce: 'response',
  responsiblity: 'responsibility',
  restricion: 'restriction',
  retreive: 'retrieve',
  satelite: 'satellite',
  scedule: 'schedule',
  scheduel: 'schedule',
  seperate: 'separate',
  seperation: 'separation',
  senor: 'sensor',
  sensore: 'sensor',
  seqence: 'sequence',
  servce: 'service',
  signl: 'signal',
  signlas: 'signals',
  similiar: 'similar',
  simualtion: 'simulation',
  simulaton: 'simulation',
  softwre: 'software',
  sofwares: 'software',
  soluton: 'solution',
  specfic: 'specific',
  specifcation: 'specification',
  spefic: 'specific',
  stablity: 'stability',
  standrad: 'standard',
  statment: 'statement',
  stratgy: 'strategy',
  stucture: 'structure',
  studnet: 'student',
  submitt: 'submit',
  submision: 'submission',
  succesful: 'successful',
  sucessful: 'successful',
  sufficent: 'sufficient',
  sumary: 'summary',
  superviser: 'supervisor',
  suport: 'support',
  sustanable: 'sustainable',
  sustainble: 'sustainable',
  sysytem: 'system',
  sytem: 'system',
  systm: 'system',
  tecnical: 'technical',
  techincal: 'technical',
  tecnology: 'technology',
  technolgy: 'technology',
  teh: 'the',
  temprature: 'temperature',
  temperture: 'temperature',
  thier: 'their',
  thresold: 'threshold',
  threshhold: 'threshold',
  throughoutput: 'throughput',
  througput: 'throughput',
  timming: 'timing',
  topolgy: 'topology',
  traditonal: 'traditional',
  tranfer: 'transfer',
  transfrom: 'transform',
  transmiter: 'transmitter',
  transmiting: 'transmitting',
  transmision: 'transmission',
  trasmiter: 'transmitter',
  untill: 'until',
  usefull: 'useful',
  utilzation: 'utilization',
  validaton: 'validation',
  varible: 'variable',
  varification: 'verification',
  verfication: 'verification',
  visiblity: 'visibility',
  volatge: 'voltage',
  wavelenght: 'wavelength',
  wireles: 'wireless',
  wirelss: 'wireless',
  writting: 'writing',
};

function preserveCase(original: string, replacement: string): string {
  if (original === original.toUpperCase()) {
    return replacement.toUpperCase();
  }
  if (original[0] && original[0] === original[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/**
 * Strips LaTeX math regions (`$$...$$` and `$...$`) by replacing them with spaces
 * of identical length so character indices remain accurate for replacement.
 */
function maskLatexRegions(text: string): string {
  return text
    .replace(/\$\$[\s\S]*?\$\$/g, (m) => ' '.repeat(m.length))
    .replace(/\$[^$\n]*?\$/g, (m) => ' '.repeat(m.length));
}

/**
 * Extracts unique alphabetic candidate words (excluding LaTeX math and ALL-CAPS acronyms).
 */
export function extractCandidateWords(text: string): string[] {
  if (!text || !text.trim()) return [];
  const masked = maskLatexRegions(text);
  const words = new Set<string>();
  const wordRegex = /\b[A-Za-z]{2,}\b/g;
  let match: RegExpExecArray | null;

  while ((match = wordRegex.exec(masked)) !== null) {
    const word = match[0];
    if (word === word.toUpperCase()) continue;
    words.add(word);
  }
  return Array.from(words);
}

/**
 * Scans text for spelling mistakes while ignoring LaTeX math blocks.
 * Combines instant common-typo rules with optional full-dictionary results.
 */
export function findSpellingIssues(
  text: string,
  extraMisspelled?: Record<string, string | null>
): SpellIssue[] {
  if (!text || !text.trim()) return [];

  const masked = maskLatexRegions(text);
  const issues: SpellIssue[] = [];
  const wordRegex = /\b[A-Za-z]{2,}\b/g;
  let match: RegExpExecArray | null;

  while ((match = wordRegex.exec(masked)) !== null) {
    const word = match[0];
    // Skip all-caps acronyms (e.g., FPGA, VLSI, MIMO, IEEE)
    if (word.length >= 2 && word === word.toUpperCase()) {
      continue;
    }
    const lower = word.toLowerCase();
    const typoFix = COMMON_TYPOS[lower];
    if (typoFix && typoFix !== lower) {
      issues.push({
        word,
        suggestion: preserveCase(word, typoFix),
        index: match.index,
        length: word.length,
      });
      continue;
    }

    if (extraMisspelled && Object.prototype.hasOwnProperty.call(extraMisspelled, word)) {
      const dictSuggestion = extraMisspelled[word];
      issues.push({
        word,
        suggestion: dictSuggestion ? preserveCase(word, dictSuggestion) : word,
        index: match.index,
        length: word.length,
      });
    }
  }

  return issues;
}

/**
 * Applies a single SpellIssue replacement at its exact offset.
 */
export function applySpellFix(text: string, issue: SpellIssue): string {
  const currentSlice = text.slice(issue.index, issue.index + issue.length);
  if (currentSlice !== issue.word) {
    return text;
  }
  return text.slice(0, issue.index) + issue.suggestion + text.slice(issue.index + issue.length);
}

/**
 * Applies all detected spelling fixes from right to left so offsets stay valid.
 */
export function applyAllSpellFixes(
  text: string,
  extraMisspelled?: Record<string, string | null>
): string {
  const issues = findSpellingIssues(text, extraMisspelled).filter(
    (issue) => issue.suggestion !== issue.word
  );
  let next = text;
  for (let i = issues.length - 1; i >= 0; i--) {
    next = applySpellFix(next, issues[i]);
  }
  return next;
}
