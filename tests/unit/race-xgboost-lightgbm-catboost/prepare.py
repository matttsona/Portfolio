"""Makes the two tables of the race of the lesson "XGBoost, LightGBM e CatBoost" from the files of the UCI repository.

    python -I prepare.py <apartments_for_rent_classified_10K.csv> <CCPP/Folds5x2_pp.xlsx>

It writes rent.json and plant.json beside itself, and the first 2000 flats in the lesson's data folder. Of the rent
adverts only the columns the lesson uses are kept: no title, text, address or coordinates. Needs pandas and openpyxl.
"""
import hashlib
import json
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
LESSON = HERE.parents[2] / "src/contents/learn/lessons/xgboost-lightgbm-catboost/data/flats.json"
FILES = {
    "rent": "522df3a6170cdd83adf6ba1fe5a0c9143fbdb23bc36d671fbd870916727202fd",
    "plant": "ccd490981db2a2f079963b3d9f0aea30d9d338900a0285428dfc6385396f4651",
}
SHOWN = 2000


def checked(path, name):
    found = hashlib.sha256(Path(path).read_bytes()).hexdigest()
    if FILES[name] != found:
        sys.exit(f"{path}: not the file the lesson was made with ({found})")
    return found


def number(value):
    return None if pd.isna(value) else int(value) if float(value).is_integer() else round(float(value), 2)


def write(path, about, rows):
    head = json.dumps(about, ensure_ascii=False, indent=2)
    lines = ",\n".join(json.dumps(row, separators=(",", ":")) for row in rows)
    path.write_bytes(f'{head[:-2]},\n  "rows": [\n{lines}\n]\n}}\n'.encode("utf-8"))


def rent(path):
    mark = checked(path, "rent")
    table = pd.read_csv(path, sep=";", encoding="cp1252", low_memory=False)
    print("adverts", len(table))
    for name, keep in [
        ("a flat, paid by the month", lambda t: (t.category == "housing/rent/apartment") & (t.price_type == "Monthly")),
        ("city known", lambda t: t.cityname.notna() & t.state.notna()),
        ("at most 5000 dollars", lambda t: t.price <= 5000),
        ("not a copy", lambda t: ~t.duplicated(["latitude", "longitude", "price", "square_feet", "bedrooms", "bathrooms"])),
    ]:
        table = table[keep(table)]
        print(f"{name}: {len(table)} left")
    table = table.sample(frac=1, random_state=1)
    flats = pd.DataFrame({
        "m2": (table.square_feet * 0.09290304).round(1),
        "bedrooms": table.bedrooms,
        "bathrooms": table.bathrooms,
        "extras": table.amenities.str.split(",").str.len(),
        "cats": table.pets_allowed.str.contains("Cats").fillna(False).astype(int),
        "dogs": table.pets_allowed.str.contains("Dogs").fillna(False).astype(int),
        "photo": table.has_photo,
        "site": table.source,
        "state": table.state,
        "city": table.cityname + ", " + table.state,
        "rent": table.price.astype(int),
    })
    about = {
        "source": "https://doi.org/10.24432/C5X623",
        "title": "Apartment for Rent Classified, UCI Machine Learning Repository, 2019",
        "licence": "CC BY 4.0",
        "changes": "Flats paid by the month, with a known city, up to 5000 dollars, without copies; in random order; square feet turned into square metres; only these columns.",
        "sha256": mark,
        "columns": list(flats.columns),
    }
    for few, path in [(len(flats), HERE / "rent.json"), (SHOWN, LESSON)]:
        part = flats.head(few).copy()
        names = {}
        for column in ["photo", "site", "state", "city"]:
            names[column] = sorted(part[column].unique())
            part[column] = part[column].map(names[column].index)
        path.parent.mkdir(parents=True, exist_ok=True)
        write(path, {**about, "names": names}, [[number(value) for value in row] for row in part.itertuples(index=False)])


def plant(path):
    mark = checked(path, "plant")
    table = pd.read_excel(path, sheet_name=0)
    print("hours", len(table), "different", len(table.drop_duplicates()))
    table = table.drop_duplicates()
    write(HERE / "plant.json", {
        "source": "https://doi.org/10.24432/C5002N",
        "title": "Combined Cycle Power Plant (Pınar Tüfekci, Heysem Kaya), UCI Machine Learning Repository, 2014",
        "licence": "CC BY 4.0",
        "changes": "Without copies of the same row.",
        "sha256": mark,
        "columns": ["temperature", "vacuum", "pressure", "humidity", "power"],
    }, [[number(value) for value in row] for row in table[["AT", "V", "AP", "RH", "PE"]].itertuples(index=False)])


rent(sys.argv[1])
plant(sys.argv[2])
