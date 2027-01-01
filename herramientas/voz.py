#!/usr/bin/env python3
"""Graba los audios de «Escuchar» y escribe public/voz/lista.js.

Voz: Alex, del modelo Kokoro multi-lang v1.0 (licencia Apache 2.0). El audio se
genera una sola vez en la computadora de quien publica; la app no envía nada.

  pip install "sherpa-onnx==1.12.28" soundfile     (la 2.0.4 falla en español)
  Modelos (releases de github.com/k2-fsa/sherpa-onnx):
    tts-models/kokoro-multi-lang-v1_0.tar.bz2
    asr-models/sherpa-onnx-whisper-small.tar.bz2   (solo para --revisar)
  Además hace falta ffmpeg.

  python3 herramientas/voz.py --modelo DIR [--revisar DIR_WHISPER] [--otra-vez TEXTO]

Solo graba las frases que faltan y borra las que ya no se usan. Después correr
node herramientas/version.js.
"""
import argparse, hashlib, json, re, subprocess, sys, tempfile, unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VOZ = RAIZ / 'public' / 'voz'
LISTA = VOZ / 'lista.js'
CABEZA = '/* Lo escribe herramientas/voz.py. No editar a mano. */\nself.VIGIA_VOZ = '
ALEX, VELOCIDAD = 29, 0.92
# Cómo se dice lo que en pantalla va en cifras: sin esto lee «uno hora».
LECTURA = [('en 1 hora', 'en una hora'), ('en 6 horas', 'en seis horas'),
           ('3 o más', 'tres o más'), ('4 o más', 'cuatro o más'), ('al 106', 'al ciento seis'),
           # Una coma donde la voz juntaba dos palabras y cambiaba lo que se oye.
           ('¿Estás orinando', '¿Estás, orinando'), ('encías o la nariz', 'encías, o la nariz'),
           ('Cuenta si son', 'Cuenta; si son'), ('También cuenta si', 'También cuenta, si')]
# Con un solo punto se oye «muy pocos».
FINAL = {'Orina muy poco': 'Orina muy poco...'}
# Frases que a la velocidad normal juntan dos palabras.
DESPACIO = ('Cuenta si son',)


def textos():
    js = "console.log(JSON.stringify(require('./public/logica.js').textosDeVoz()))"
    return list(dict.fromkeys(json.loads(subprocess.check_output(['node', '-e', js], cwd=RAIZ))))


def hablado(texto):
    if texto.rstrip('.') in FINAL:
        return FINAL[texto.rstrip('.')]
    for cifra, dicho in LECTURA:
        texto = texto.replace(cifra, dicho)
    if re.search(r'\d', texto):
        sys.exit(f'Cifra sin forma de decirla en LECTURA: {texto}')
    return texto if texto[-1] in '.?!' else texto + '.'


def corto(datos):
    return hashlib.sha256(datos).hexdigest()[:8]


def anterior():
    if not LISTA.exists():
        return {}
    return json.loads(LISTA.read_text(encoding='utf-8').split('self.VIGIA_VOZ = ', 1)[1].rstrip(';\n'))['audios']


def grabar(motor, texto, sf):
    vel = 0.85 if any(x in texto for x in DESPACIO) else VELOCIDAD
    r = motor.generate(hablado(texto), sid=ALEX, speed=vel)
    with tempfile.TemporaryDirectory() as d:
        wav, mp3 = Path(d) / 'a.wav', Path(d) / 'a.mp3'
        sf.write(wav, r.samples, r.sample_rate)
        subprocess.run(['ffmpeg', '-v', 'error', '-i', str(wav), '-af', 'loudnorm=I=-16:TP=-1.5',
                        '-ac', '1', '-ar', '24000', '-b:a', '48k', '-map_metadata', '-1', str(mp3)], check=True)
        return mp3.read_bytes()


def palabras(texto):
    t = unicodedata.normalize('NFD', texto.lower())
    t = ''.join(c for c in t if not unicodedata.combining(c)).replace('v', 'b')  # suenan igual
    for a, b in [('106', 'ciento seis'), ('1', 'una'), ('3', 'tres'), ('4', 'cuatro'), ('6', 'seis')]:
        t = re.sub(rf'\b{a}\b', b, t)
    return re.findall(r'[a-z]+', t)


def revisar(audios, carpeta, so, sf):
    d = Path(carpeta)
    oido = so.OfflineRecognizer.from_whisper(
        encoder=str(d / 'small-encoder.onnx'), decoder=str(d / 'small-decoder.onnx'),
        tokens=str(d / 'small-tokens.txt'), language='es', num_threads=4)
    distintos = 0
    with tempfile.TemporaryDirectory() as t:
        for texto, archivo in audios.items():
            wav = Path(t) / 'a.wav'
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(VOZ / archivo), '-ar', '16000', '-ac', '1', str(wav)], check=True)
            muestras, hz = sf.read(wav, dtype='float32')
            s = oido.create_stream()
            s.accept_waveform(hz, muestras)
            oido.decode_stream(s)
            if palabras(s.result.text) != palabras(texto):
                distintos += 1
                print(f'DISTINTO {archivo}\n  pantalla: {texto}\n  oído:     {s.result.text.strip()}')
    print(f'Revisados {len(audios)}, distintos {distintos}')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--modelo', required=True)
    p.add_argument('--revisar')
    p.add_argument('--otra-vez', action='append', default=[], help='regrabar las frases que contengan este texto')
    a = p.parse_args()
    import sherpa_onnx as so
    import soundfile as sf

    k = Path(a.modelo)
    motor = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(
        model=str(k / 'model.onnx'), voices=str(k / 'voices.bin'), tokens=str(k / 'tokens.txt'),
        data_dir=str(k / 'espeak-ng-data'), dict_dir=str(k / 'dict'), lexicon='', lang='es'), num_threads=4)))
    VOZ.mkdir(exist_ok=True)
    viejos, audios = anterior(), {}
    for texto in textos():
        archivo = viejos.get(texto)
        if not archivo or not (VOZ / archivo).exists() or any(x in texto for x in a.otra_vez):
            datos = grabar(motor, texto, sf)
            archivo = f'{corto(texto.encode())}-{corto(datos)}.mp3'
            (VOZ / archivo).write_bytes(datos)
            print('grabado', archivo, texto[:50])
        audios[texto] = archivo
    for sobra in VOZ.glob('*.mp3'):
        if sobra.name not in audios.values():
            sobra.unlink()
    LISTA.write_text(CABEZA + json.dumps({'voz': 'Kokoro, Alex', 'audios': audios}, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
    print(len(audios), 'audios,', sum((VOZ / x).stat().st_size for x in audios.values()) // 1024, 'KB')
    if a.revisar:
        revisar(audios, a.revisar, so, sf)


if __name__ == '__main__':
    main()
