"""Actualiza los datos de la web SismoEscuela volviendo a ejecutar el notebook CRISP-DM.

Uso:
    python herramientas/actualizar_datos.py --proyecto RUTA_A_LA_CARPETA_DEL_PROYECTO

Requisitos (en el entorno del proyecto):
    pip install pandas openpyxl lxml scikit-learn scipy matplotlib shapely global-land-mask nbconvert ipykernel
"""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]


def main():
    ap = argparse.ArgumentParser(description='Regenera data/datos.js a partir del catálogo del IGP.')
    ap.add_argument('--proyecto', required=True, help='Carpeta que contiene SismoEscuela_CRISP-DM.ipynb y data/raw/')
    args = ap.parse_args()
    proyecto = Path(args.proyecto).resolve()
    nb = proyecto / 'SismoEscuela_CRISP-DM.ipynb'
    if not nb.exists():
        sys.exit(f'No se encontró el notebook en {nb}')

    print('1/3 Ejecutando el notebook (fases 1 a 6 de CRISP-DM)...')
    r = subprocess.run([sys.executable, '-m', 'jupyter', 'nbconvert', '--to', 'notebook', '--execute', '--inplace',
                        '--ExecutePreprocessor.timeout=1200', nb.name], cwd=proyecto)
    if r.returncode != 0:
        sys.exit('El notebook terminó con errores. Revise el mensaje anterior.')

    origen = proyecto / 'salidas' / 'datos.js'
    destino = WEB / 'data' / 'datos.js'
    shutil.copy2(origen, destino)
    print(f'2/3 Datos actualizados: {destino} ({destino.stat().st_size // 1024} KB)')
    colegios = proyecto / 'salidas' / 'colegios.js'          # capa de colegios (notebook §6.1b, padrón Minedu – ESCALE)
    if colegios.exists():
        shutil.copy2(colegios, WEB / 'data' / 'colegios.js')
        print('    Colegios actualizados: data/colegios.js')
    r = subprocess.run([sys.executable, str(WEB / 'herramientas' / 'generar_extra.py'), '--proyecto', str(proyecto)])
    if r.returncode != 0:
        sys.exit('No se pudo generar data/extra.js.')
    print('3/3 Resultados complementarios actualizados: data/extra.js')
    print('Listo. Vuelva a publicar la carpeta de la web.')


if __name__ == '__main__':
    main()
