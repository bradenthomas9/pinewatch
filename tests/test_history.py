"""Run with PYTHONPATH=scripts python -m unittest discover -s tests."""
import unittest
import numpy as np
from history import histories


class HistoryTest(unittest.TestCase):
    def test_timing_and_repeated_loss(self):
        samples = [
            "0000000000000000",  # forest throughout
            "0400000000000000",  # isolated flip
            "0440000000000000",  # back by year ten
            "0440000000000440",  # gone again, just one year back
            "0444444444400000",  # forest only at year ten, not nine
            "0000000000000011",  # too recent for ten-year test
            "0440000000000111",  # returned by ten then developed
        ]
        stack = np.array([list(map(int, s)) for s in samples], dtype=np.uint8).T
        rows = dict(histories(stack, np.ones(len(samples), dtype=int), 2000, 1))
        end = rows["2000-2015"]
        self.assertEqual(rows["2000-2005"]["returned"][0], 3)
        self.assertEqual(end["single"][0], 1)
        self.assertEqual(end["departed"][0], 5)
        self.assertEqual(end["returned"][0], 2)
        self.assertEqual(end["recent"][0], 1)
        self.assertEqual(end["developed"][0], 2)
        self.assertEqual(end["eligible"][0], 4)
        self.assertEqual(end["tenBack"][0], 3)
