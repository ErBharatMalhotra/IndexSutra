"""Read only series metadata from locally downloaded EIA bulk ZIPs."""
import json
import pathlib
import re
import zipfile

ROOT = pathlib.Path(".cache/eia")
DATASETS = ["SEDS", "INTL", "COAL", "NG", "PET", "EMISS", "STEO", "ELEC"]


def main():
    temporary = ROOT / "series.tmp"
    counts = {}
    with temporary.open("w", encoding="utf-8", newline="\n") as out:
        for dataset in DATASETS:
            count = 0
            with zipfile.ZipFile(ROOT / (dataset + ".zip")) as archive, archive.open(dataset + ".txt") as source:
                for line in source:
                    if line.strip() in (b"", b"discontinued"):
                        continue
                    item = json.loads(line)
                    if not isinstance(item.get("series_id"), str) or item.get("copyright") != "None":
                        continue
                    if not re.fullmatch(r"[A-Z0-9_]+(?:\.[A-Za-z0-9_-]+)+", item["series_id"]):
                        continue
                    selected = {k: item.get(k) for k in
                                ("series_id", "name", "units", "f", "copyright", "start", "end", "last_updated")}
                    selected["dataset"] = dataset
                    out.write(json.dumps(selected, ensure_ascii=False) + "\n")
                    count += 1
            if not count:
                raise ValueError("Empty EIA dataset: " + dataset)
            counts[dataset] = count
            print(dataset, count, flush=True)
    temporary.replace(ROOT / "series.jsonl")
    (ROOT / "counts.json").write_text(json.dumps(counts), encoding="utf-8")


if __name__ == "__main__":
    main()
