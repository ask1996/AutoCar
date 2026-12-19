"""The car's brain: a small feed-forward network with step activation.

Port of ``src/core/network.js``. A neuron outputs 1 when the weighted sum of
its inputs is greater than its bias, otherwise 0. There is no backprop; the
network is trained by mutating the best brain of each generation.

``to_dict`` / ``from_dict`` use the same shape as the brains the browser
saves (``{"levels": [{"inputs", "outputs", "biases", "weights"}]}``), so a
brain exported from the simulator can be loaded here.
"""

from __future__ import annotations

import copy
import random
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from typing import Any

from .geometry import lerp

Rng = Callable[[], float]
"""A source of random floats in [0, 1), e.g. ``random.Random(seed).random``."""


@dataclass
class Level:
    biases: list[float]
    # weights[i][j] joins input i to output j, same layout as the JS version.
    weights: list[list[float]]
    inputs: list[float] = field(default_factory=list)
    outputs: list[float] = field(default_factory=list)

    @classmethod
    def random(cls, input_count: int, output_count: int, rng: Rng) -> Level:
        # Same draw order as the JS constructor (all weights, then biases), so
        # the same seeded rng gives the same level in both languages.
        weights = [
            [rng() * 2 - 1 for _ in range(output_count)] for _ in range(input_count)
        ]
        biases = [rng() * 2 - 1 for _ in range(output_count)]
        return cls(
            biases=biases,
            weights=weights,
            inputs=[0.0] * input_count,
            outputs=[0.0] * output_count,
        )

    def feed_forward(self, given_inputs: Sequence[float]) -> list[float]:
        if len(given_inputs) != len(self.weights):
            raise ValueError(
                f"expected {len(self.weights)} inputs, got {len(given_inputs)}"
            )
        self.inputs = list(given_inputs)
        self.outputs = []
        for j, bias in enumerate(self.biases):
            total = sum(x * self.weights[i][j] for i, x in enumerate(self.inputs))
            self.outputs.append(1 if total > bias else 0)
        return self.outputs


@dataclass
class NeuralNetwork:
    levels: list[Level]

    @classmethod
    def random(
        cls, neuron_counts: Sequence[int], rng: Rng | None = None
    ) -> NeuralNetwork:
        """A network with random weights, e.g. ``random([5, 6, 4])``."""
        if len(neuron_counts) < 2:
            raise ValueError("need at least an input and an output layer")
        rng = rng or random.random
        return cls(
            [
                Level.random(neuron_counts[i], neuron_counts[i + 1], rng)
                for i in range(len(neuron_counts) - 1)
            ]
        )

    def feed_forward(self, inputs: Sequence[float]) -> list[float]:
        outputs = list(inputs)
        for level in self.levels:
            outputs = level.feed_forward(outputs)
        return outputs

    def mutate(self, amount: float = 1.0, rng: Rng | None = None) -> None:
        """Move every bias and weight towards a fresh random value, in place.

        ``amount`` 0 leaves the network as it is, 1 replaces it with a fully
        random one.
        """
        rng = rng or random.random
        for level in self.levels:
            level.biases = [lerp(b, rng() * 2 - 1, amount) for b in level.biases]
            level.weights = [
                [lerp(w, rng() * 2 - 1, amount) for w in row] for row in level.weights
            ]

    def clone(self) -> NeuralNetwork:
        return copy.deepcopy(self)

    def to_dict(self) -> dict[str, Any]:
        return {
            "levels": [
                {
                    "inputs": list(level.inputs),
                    "outputs": list(level.outputs),
                    "biases": list(level.biases),
                    "weights": [list(row) for row in level.weights],
                }
                for level in self.levels
            ]
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> NeuralNetwork:
        """Load a brain saved by the browser simulator (parsed JSON)."""
        levels = []
        for raw in data["levels"]:
            weights = [[float(w) for w in row] for row in raw["weights"]]
            biases = [float(b) for b in raw["biases"]]
            if any(len(row) != len(biases) for row in weights):
                raise ValueError("each weight row needs one entry per bias")
            levels.append(
                Level(
                    biases=biases,
                    weights=weights,
                    inputs=[0.0] * len(weights),
                    outputs=[0.0] * len(biases),
                )
            )
        for prev, nxt in zip(levels, levels[1:], strict=False):
            if len(prev.biases) != len(nxt.weights):
                raise ValueError("level sizes do not line up")
        return cls(levels)
