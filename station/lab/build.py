from pathlib import Path
root=Path(__file__).resolve().parent
def read(name):return (root/name).read_text(encoding="utf-8")
shell=read("shell.html").replace("/*engine*/",read("engine.js"))
app=read("app.js")
(root/"preview.html").write_text(shell.replace("/*app*/",app+read("report.js")),encoding="utf-8")
live=app[:app.index("let b=0")].replace("names=['하루','제이','솔','루키','나무','유니']","names=[]").split(",bases=")[0]+"\n"+app[app.index("const colors"):app.index("let b=0")]+"let b=0,t=0;\n"+app[app.index("function heart("):app.index("function guide(")]
(root/"station.html").write_text(shell.replace('<option>Gentle','<option value="0">Gentle').replace('<option>Bomb','<option value="1">Bomb').replace('/*app*/',live+read("local.js")),encoding="utf-8")
