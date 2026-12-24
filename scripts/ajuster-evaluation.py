"""Quels termes du barème de l'Expert mènent vraiment à la victoire ?

    python3 scripts/ajuster-evaluation.py positions*.jsonl

Entrée : les fichiers de scripts/collecte-evaluation.js. Régression logistique
(régularisée vers « le barème a raison », coefficient 1) :
    P(victoire du joueur qui vient de jouer) = sigma(k * somme(m_i * terme_i))
Un multiplicateur m_i proche de 1 confirme le poids ; 0,3 dit que le terme est
sur-coté trois fois ; 2, qu'il est sous-coté. L'écart-type (parties tirées avec
remise) dit si l'on peut s'y fier. Le résultat est corrélation, pas preuve :
une correction se confirme en self-play."""
import json
import sys

import numpy as np


def lire(chemins):
    parties = []
    for chemin in chemins:
        for ligne in open(chemin):
            try:
                partie = json.loads(ligne)
            except ValueError:
                continue
            parties.append(partie)
    return parties


def issue(partie):
    v, s = partie["vainqueur"], partie["scores"]
    if v in (0, 1):
        return v
    return None if s[0] == s[1] else int(s[1] > s[0])


def matrice(parties):
    noms = sorted({t for p in parties for x in p["positions"] for t in x["termes"]})
    rang = {n: i for i, n in enumerate(noms)}
    X, y, g, tours = [], [], [], []
    for k, p in enumerate(parties):
        gagnant = issue(p)
        for pos in p["positions"]:
            ligne = np.zeros(len(noms))
            for t, m in pos["termes"].items():
                ligne[rang[t]] = np.clip(m, -20000, 20000)
            X.append(ligne / 1000)
            y.append(0.5 if gagnant is None else float(gagnant == pos["j"]))
            g.append(k)
            tours.append(pos["t"])
    return noms, np.array(X), np.array(y), np.array(g), np.array(tours)


def ajuster(X, y, poids, raideur):
    """Newton : échelle k et constante libres, m_i rappelés vers k."""
    n = X.shape[1]
    A = np.hstack([X, np.ones((len(X), 1))])
    k = 0.1
    b = np.append(np.full(n, k), 0.0)
    for _ in range(40):
        p = 1 / (1 + np.exp(-np.clip(A @ b, -30, 30)))
        w = poids * p * (1 - p) + 1e-9
        rappel = np.append(np.full(n, raideur), 0.0)
        cible = np.append(np.full(n, k), 0.0)
        grad = A.T @ (poids * (y - p)) - rappel * (b - cible)
        H = (A * w[:, None]).T @ A + np.diag(rappel) + 1e-6 * np.eye(n + 1)
        pas = np.linalg.solve(H, grad)
        b = b + pas
        k = max(1e-3, np.average(b[:n], weights=np.abs(X).mean(0) + 1e-6))
        if np.abs(pas).max() < 1e-6:
            break
    return b


def main():
    parties = lire(sys.argv[1:])
    noms, X, y, g, tours = matrice(parties)
    print(f"{len(parties)} parties, {len(X)} positions")
    b = ajuster(X, y, np.ones(len(X)), 30)
    rng = np.random.default_rng(0)
    tirages = []
    for _ in range(40):
        c = np.bincount(rng.integers(0, len(parties), len(parties)), minlength=len(parties))
        tirages.append(ajuster(X, y, c[g].astype(float), 30))
    ref = noms.index("positionCouronne")
    et = np.std([t[:-1] / t[ref] for t in tirages], axis=0)
    perte = lambda s: -np.mean(y * np.log(s) + (1 - y) * np.log(1 - s))
    sig = lambda z: np.clip(1 / (1 + np.exp(-z)), 1e-6, 1 - 1e-6)
    somme = X.sum(1)
    k = min(np.linspace(0.005, 0.6, 200), key=lambda k: perte(sig(k * somme)))
    print(f"perte : barème actuel {perte(sig(k * somme)):.4f}, ajusté {perte(sig(X @ b[:-1] + b[-1])):.4f}")
    print(f"{'terme':26}{'multiplicateur':>15}{'± ':>8}{'|montant| moyen':>18}")
    for i in np.argsort(-np.abs(X).mean(0)):
        print(f"{noms[i]:26}{b[i] / b[ref]:15.2f}{et[i]:8.2f}{1000 * np.abs(X[:, i]).mean():18.0f}")


if __name__ == "__main__":
    main()
