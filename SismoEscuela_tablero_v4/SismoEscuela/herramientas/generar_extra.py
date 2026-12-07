"""Genera data/extra.js (resultados complementarios para los gráficos de modelos de la web).

Lee del proyecto del notebook:
  - salidas/metricas.json  (zonas K-means, silueta, validación del modelo distrital)
  - data/raw/datos_sismicos_IGP_*.xlsx (curva de Gutenberg-Richter en la zona de modelamiento)
Uso:
    python herramientas/generar_extra.py --proyecto RUTA_A_LA_CARPETA_DEL_PROYECTO
"""
import argparse, json
from pathlib import Path
import numpy as np
import pandas as pd

WEB = Path(__file__).resolve().parents[1]
ZM = {'lat': (-13.6, -10.8), 'lon': (-78.6, -75.8)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--proyecto', required=True)
    p = Path(ap.parse_args().proyecto).resolve()
    met = json.loads((p / 'salidas' / 'metricas.json').read_text(encoding='utf-8'))
    raw = sorted((p / 'data' / 'raw').glob('*.xlsx'))[0]
    r = pd.read_excel(raw)
    r.columns = ['fecha', 'hora', 'lat', 'lon', 'prof', 'mag']
    z = r[r.lat.between(*ZM['lat']) & r.lon.between(*ZM['lon'])]
    bins = np.round(np.arange(4.5, z.mag.max() + 0.05, 0.1), 1)
    gr = [{'m': float(m), 'n': int((z.mag >= m - 1e-9).sum())} for m in bins]
    gr = [g for g in gr if g['n'] > 0]
    extra = {
        'catalogo_nacional': int(len(r)), 'zona_modelamiento': int(len(z)), 'zm_m45': int(met.get('n_zm45', 0)),
        'gr': gr, 'gr_mc': 5.0, 'b': met['b'], 'b_err': met['b_err'], 'lam5': met['lam5'], 'n_zm_m5': met['n_zm_m5'],
        'zonas': met['zonas'], 'silueta': [{'k': int(k), 's': v} for k, v in met['sil'].items()],
        'validacion': [
            {'modelo': 'KDE + binomial negativa (seleccionado)', 'brier': met['brier_mod'], 'p_media': met['p_media_bt'], 'obs': met['obs_bt']},
            {'modelo': 'Línea base (frecuencia histórica)', 'brier': met['brier_base'], 'p_media': 0.270, 'obs': met['obs_bt']},
            {'modelo': 'KDE + Poisson', 'brier': met['brier_poisson'], 'p_media': 0.509, 'obs': met['obs_bt']},
        ],
        'chi2': met['chi2'], 'p_chi': met['p_chi'], 'rho': met['rho'], 'media': met['mu'], 'varianza': met['var'],
        'n_train': met['n_train'], 'n_test': met['n_test'], 'pct_escolar_m5': met['pct_escolar_m5'],
    }
    out = WEB / 'data' / 'extra.js'
    out.write_text('window.SISMO_EXTRA = ' + json.dumps(extra, ensure_ascii=False) + ';\n', encoding='utf-8')
    print(f'extra.js generado: {out}')


if __name__ == '__main__':
    main()
