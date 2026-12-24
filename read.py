"""Reads a list of dates (JSON on stdin) in the ways people use in Python."""
import json
import sys
import warnings

import dateparser
import pandas as pd
import polars as pl
from dateutil import parser

warnings.simplefilter("ignore")


def each(read):
    """Every date by itself. None when the reader refuses it."""
    def one(text):
        try:
            return read(text).strftime("%Y-%m-%d")
        except (ValueError, AttributeError):
            return None
    return lambda column: [one(text) for text in column]


def frame(**options):
    def read(column):
        days = pd.to_datetime(pd.Series(column), **options)
        return [None if pd.isna(day) else day.strftime("%Y-%m-%d") for day in days]
    return read


READERS = {
    "dateutil parse": each(parser.parse),
    "dateparser parse": each(dateparser.parse),
    "pandas to_datetime": frame(),
    "pandas to_datetime, errors='coerce'": frame(errors="coerce"),
    "pandas to_datetime, format='mixed'": frame(format="mixed"),
    "polars str.to_date": lambda column: [str(day) for day in pl.Series(column).str.to_date()],
}

if __name__ == "__main__":
    out = []
    for column in json.load(sys.stdin):
        found = {}
        for name, read in READERS.items():
            try:
                found[name] = read(column)
            except (ValueError, pl.exceptions.PolarsError):
                found[name] = [None] * len(column)  # The whole column is refused.
        out.append(found)
    json.dump(out, sys.stdout)
