"""Days, months and the legal holidays of the German Länder; used by build.py and aufgaben.py."""
from datetime import date, timedelta

WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"]
MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober",
          "November", "Dezember"]
LAENDER = {"BW": "Baden-Württemberg", "BY": "Bayern", "BE": "Berlin", "BB": "Brandenburg", "HB": "Bremen", "HH": "Hamburg",
           "HE": "Hessen", "MV": "Mecklenburg-Vorpommern", "NI": "Niedersachsen", "NW": "Nordrhein-Westfalen", "RP": "Rheinland-Pfalz",
           "SL": "Saarland", "SN": "Sachsen", "ST": "Sachsen-Anhalt", "SH": "Schleswig-Holstein", "TH": "Thüringen"}


def feiertage(jahr, land=None):
    """The legal holidays of a year as [(date, name, note)], for one Land or, without one, those that are free in all of Germany.
    "note" says where in the Land the day is free, if not everywhere. Source: the holiday laws of the Länder (list of the DGB)."""
    a, b, c = jahr % 19, jahr // 100, jahr % 100  # Easter Sunday (Gregorian calendar)
    h = (19 * a + b - b // 4 - (b - (b + 8) // 25 + 1) // 3 + 15) % 30
    n = (32 + 2 * (b % 4) + 2 * (c // 4) - h - c % 4) % 7
    m = (a + 11 * h + 22 * n) // 451
    ostern = date(jahr, (h + n - 7 * m + 114) // 31, (h + n - 7 * m + 114) % 31 + 1)
    nach = lambda tage: ostern + timedelta(days=tage)
    busstag = date(jahr, 11, 22) - timedelta(days=(date(jahr, 11, 22).weekday() - 2) % 7)  # the Wednesday from 16 to 22 November
    liste = [(date(jahr, 1, 1), "Neujahr", None), (date(jahr, 1, 6), "Heilige Drei Könige", "BW BY ST"), (date(jahr, 3, 8), "Internationaler Frauentag", "BE MV"),
             (nach(-2), "Karfreitag", None), (nach(0), "Ostersonntag", "BB"), (nach(1), "Ostermontag", None), (date(jahr, 5, 1), "Tag der Arbeit", None),
             (nach(39), "Christi Himmelfahrt", None), (nach(49), "Pfingstsonntag", "BB"), (nach(50), "Pfingstmontag", None),
             (nach(60), "Fronleichnam", "BW BY HE NW RP SL SN TH"), (date(jahr, 8, 8), "Augsburger Friedensfest", "BY"), (date(jahr, 8, 15), "Mariä Himmelfahrt", "BY SL"),
             (date(jahr, 9, 20), "Weltkindertag", "TH"), (date(jahr, 10, 3), "Tag der Deutschen Einheit", None),
             (date(jahr, 10, 31), "Reformationstag", "BB HB HH MV NI SN ST SH TH"), (date(jahr, 11, 1), "Allerheiligen", "BW BY NW RP SL"),
             (busstag, "Buß- und Bettag", "SN"), (date(jahr, 12, 25), "1. Weihnachtstag", None), (date(jahr, 12, 26), "2. Weihnachtstag", None)]
    if jahr == 2028:  # once only: 75 years after the uprising of 1953
        liste.append((date(2028, 6, 17), "Jahrestag des Volksaufstands", "BE"))
    nur = {("Fronleichnam", "SN"): "nur in einigen Gemeinden", ("Fronleichnam", "TH"): "nur in einigen Gemeinden", ("Augsburger Friedensfest", "BY"): "nur in der Stadt Augsburg",
           ("Mariä Himmelfahrt", "BY"): "nur in vielen Gemeinden, nicht überall", ("Jahrestag des Volksaufstands", "BE"): "einmalig"}
    return [(tag, name, nur.get((name, land), "")) for tag, name, wo in sorted(liste) if wo is None or land in (wo or "").split()]
