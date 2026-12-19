import json
import random

import pytest

from sdcar.network import Level, NeuralNetwork


def seeded(seed=1):
    return random.Random(seed).random


def test_random_network_has_the_car_shape():
    net = NeuralNetwork.random([5, 6, 4], seeded())
    assert [len(level.weights) for level in net.levels] == [5, 6]
    assert [len(level.biases) for level in net.levels] == [6, 4]
    for level in net.levels:
        for value in level.biases + [w for row in level.weights for w in row]:
            assert -1 <= value < 1


def test_same_seed_gives_same_network():
    a = NeuralNetwork.random([5, 6, 4], seeded(7))
    b = NeuralNetwork.random([5, 6, 4], seeded(7))
    assert a.to_dict() == b.to_dict()


def test_step_activation_fires_only_above_the_bias():
    level = Level(biases=[0.5, 0.5], weights=[[1.0, 0.2]])
    assert level.feed_forward([1.0]) == [1, 0]
    # Exactly equal to the bias is not "greater than", so it stays off.
    assert Level(biases=[1.0], weights=[[1.0]]).feed_forward([1.0]) == [0]


def test_outputs_are_zero_or_one():
    net = NeuralNetwork.random([5, 6, 4], seeded())
    out = net.feed_forward([0.1, 0.9, 0.0, 0.5, 1.0])
    assert len(out) == 4
    assert set(out) <= {0, 1}


def test_wrong_input_count_is_an_error():
    net = NeuralNetwork.random([5, 6, 4], seeded())
    with pytest.raises(ValueError):
        net.feed_forward([0.0, 0.0])


def test_mutate_zero_keeps_and_one_replaces():
    net = NeuralNetwork.random([3, 2], seeded())
    before = net.to_dict()
    net.mutate(0, seeded(2))
    assert net.to_dict() == before
    net.mutate(1, seeded(2))
    assert net.to_dict()["levels"][0]["biases"] != before["levels"][0]["biases"]


def test_clone_is_independent():
    net = NeuralNetwork.random([3, 2], seeded())
    copy = net.clone()
    copy.mutate(1, seeded(3))
    assert copy.to_dict() != net.to_dict()


def test_round_trip_through_browser_json():
    net = NeuralNetwork.random([5, 6, 4], seeded())
    text = json.dumps(net.to_dict())
    loaded = NeuralNetwork.from_dict(json.loads(text))
    inputs = [0.3, 0.0, 0.8, 0.0, 0.1]
    assert loaded.feed_forward(inputs) == net.feed_forward(inputs)


def test_mismatched_levels_are_rejected():
    data = NeuralNetwork.random([5, 6, 4], seeded()).to_dict()
    data["levels"][1]["weights"].pop()
    with pytest.raises(ValueError):
        NeuralNetwork.from_dict(data)
