"""Render the original tutorial lines with the Cantonese trailer voice.
Run with the path to the extracted VITS Cantonese hf-xiaomaiiwn model.
Requires numpy, scipy, onnxruntime and ffmpeg. No voice model is shipped.
"""
from pathlib import Path
import subprocess
import sys
import numpy as np
import onnxruntime as ort
from scipy.signal import resample, butter, sosfilt

lines = {
    'welcome': '喂,新嚟嘅特工,跟住我啦!',
    'move': '向前行,去光圈!',
    'aim': '望住中間個白點,變紅色就可以發球啦!',
    'jump': '睇實個波,跳起避開佢!',
    'block': '開護罩,彈返畀佢!',
    'two': '得你一個,點撳兩個掣呀?',
    'rewind': '企穩,倒帶試吓!',
    'echo': '犀利喎,同過去嘅自己合作!',
    'trial': '最後一關,攞到核心就過關!',
    'done': '做得好,出發去彩虹邨啦!',
    'ready': '就係而家!',
    'hit': '搞掂,倒帶啦!',
}
field_lines = {
    'wait': '企定喺貨櫃上面,等之前嘅你幫手!',
    'deck': '到喇!行去B嗰邊開鎖!',
    'stay': '唔好行開,快啲倒帶啦!',
    'late': '時間唔夠,早啲開吊車啦!',
    'swap': '等等!呢個分身仲有用㗎!',
    'final': '兩個分身都準備好喇,去攞核心啦!',
}
lines.update(field_lines)
root = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / 'dist/assets/music'
tokens = {s.rsplit(' ',1)[0]:int(s.rsplit(' ',1)[1]) for s in (root/'tokens.txt').read_text().splitlines()}
lex = {s.split()[0]:s.split()[1:] for s in (root/'lexicon.txt').read_text().splitlines() if len(s.split())>1}
lex.update({'?':['?'],'!':['!'],',':[','],'彈':'t a ː n ˨'.split()})
lex.update({"帶":"t a ː i ˧".split(), "試":"s i ː ˧".split(), "過":"k w ɔ ː ˧".split()})
lex.update({"B":"p i ː ˥".split(), "㗎":"k a ː ˧".split()})
opt = ort.SessionOptions()
opt.intra_op_num_threads = 2
model = ort.InferenceSession(str(next(root.glob('*.onnx'))),opt)
for key, text in lines.items():
    if "--field" in sys.argv and key not in field_lines:
        continue
    ids = [0]
    for char in text:
        for phoneme in lex[char]:
            ids.extend([tokens[phoneme],0])
    inputs = dict(x=np.array([ids],np.int64),x_length=np.array([len(ids)],np.int64),
                  noise_scale=np.array([.48],'f'),length_scale=np.array([1.86],'f'),
                  noise_scale_w=np.array([.27],'f'))
    x = model.run(None,inputs)[0][0].ravel()
    sig = np.flatnonzero(abs(x)>.022*np.max(abs(x)))
    x = x[max(0,sig[0]-550):sig[-1]+1300]
    x = resample(x,int(len(x)/1.159))
    x = sosfilt(butter(2,[95,9450],btype='bandpass',fs=22050,output='sos'),x)
    x[:160]*=np.linspace(0,1,160)
    x[-360:]*=np.linspace(1,0,360)
    src = np.tanh(x/(.48*np.max(abs(x))))*.83
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar','22050','-ac','1','-i','-',
                    '-b:a','40k' if key in field_lines else '56k',str(out / ('academy-'+key+'.mp3'))],input=src.astype('<f4').tobytes(),check=True)
    print(key, round(len(x)/22050,2))
