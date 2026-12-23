"""python3 -m unittest test_audio"""
import unittest

import numpy as np

from audio import CROSSFADE_S, SR, fill_music


def tone(seconds, silence=0):
    t = np.arange(int(seconds * SR)) / SR
    return np.concatenate([np.sin(2 * np.pi * 220 * t), np.zeros(int(silence * SR))])


class FillMusicTest(unittest.TestCase):
    def test_leaves_music_long_enough_unchanged(self):
        music = tone(10)
        np.testing.assert_array_equal(fill_music(music, 8 * SR), music[:8 * SR])

    def test_fills_silent_ending(self):
        out = fill_music(tone(12, silence=8), 20 * SR)
        self.assertEqual(len(out), 20 * SR)
        self.assertTrue(all(np.abs(s).max() > 0.3 for s in out.reshape(20, SR)))

    def test_loops_very_short_music(self):
        self.assertEqual(len(fill_music(tone(CROSSFADE_S), 10 * SR)), 10 * SR)


if __name__ == "__main__":
    unittest.main()
