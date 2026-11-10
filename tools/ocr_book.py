import sys,os,json,subprocess,glob
from PIL import Image
A=os.environ.get('BOOKS_PDF_DIR') or (sys.argv[2] if len(sys.argv)>2 else 'pdfs')   # folder with the original book PDFs (not part of the repository)
BOOKS={1:'031423da',2:'0cc78b6e',3:'0fc81e2d',4:'61a06419',5:'747d948c',6:'97aa703a',7:'b44e6182',8:'d45967dd',9:'ddfc3417'}
def run(b):
    pdf=glob.glob(f'{A}/{BOOKS[b]}-*.pdf')[0]
    n=int([l for l in subprocess.check_output(['pdfinfo',pdf],text=True).splitlines() if l.startswith('Pages')][0].split()[1])
    out=f'ocr/b{b}.jsonl'
    done=set()
    if os.path.exists(out):
        done={json.loads(l)['pdf_page'] for l in open(out)}
    f=open(out,'a')
    for p in range(1,n+1):
        if p in done: continue
        base=f'tmp/b{b}_{p}'
        subprocess.run(['pdftoppm','-f',str(p),'-l',str(p),'-r','250','-gray','-png','-singlefile',pdf,base],check=True)
        png=base+'.png'
        txt=subprocess.run(['tesseract',png,'-','-l','ara+eng','--psm','3'],capture_output=True,text=True).stdout
        im=Image.open(png); w,h=im.size
        im.crop((int(w*.3),int(h*.90),int(w*.7),h)).save(base+'_n.png')
        num=subprocess.run(['tesseract',base+'_n.png','-','-l','eng','--psm','7','-c','tessedit_char_whitelist=0123456789'],capture_output=True,text=True).stdout.strip()
        f.write(json.dumps({'book':b,'pdf_page':p,'printed':num,'text':txt},ensure_ascii=False)+'\n'); f.flush()
        os.remove(png); os.remove(base+'_n.png')
if __name__=='__main__':
    for b in map(int,sys.argv[1:]): run(b)
