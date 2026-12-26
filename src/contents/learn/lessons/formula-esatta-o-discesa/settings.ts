// The rates of the race, chosen on other draws by tests/unit/counts-formula-esatta-o-discesa.ts, which writes this file.
export default {
  loose: {
    "1000x20": { descent: { rough: 0.531, exact: 0.473 }, batches: { rough: { size: 32, rate: 0.316, patience: 3 }, exact: { size: 1, rate: 0.0316, patience: 30 } } },
    "10000x20": { descent: { rough: 0.531, exact: 0.501 }, batches: { rough: { size: 32, rate: 0.316, patience: 3 }, exact: { size: 1, rate: 0.0562, patience: 10 } } },
    "100000x20": { descent: { rough: 0.501, exact: 0.501 }, batches: { rough: { size: 8, rate: 0.237, patience: 3 }, exact: { size: 8, rate: 0.178, patience: 3 } } },
    "2000x20": { descent: { rough: 0.562, exact: 0.501 }, batches: { rough: { size: 8, rate: 0.1, patience: 10 }, exact: { size: 8, rate: 0.178, patience: 3 } } },
    "2000x100": { descent: { rough: 0.501, exact: 0.473 }, batches: { rough: { size: 16, rate: 0.133, patience: 10 }, exact: { size: 1, rate: 0.01, patience: 100 } } },
    "2000x500": { descent: { rough: 0.398, exact: 0.398 }, batches: { rough: { size: 8, rate: 0.01, patience: 300 }, exact: { size: 8, rate: 0.01, patience: 300 } } },
  },
  alike: {
    "1000x20": { descent: { rough: 0.126, exact: 0.126 }, batches: { rough: { size: 2, rate: 0.0562, patience: 100 }, exact: { size: 1, rate: 0.0178, patience: 300 } } },
    "10000x20": { descent: { rough: 0.126, exact: 0.133 }, batches: { rough: { size: 4, rate: 0.0562, patience: 100 }, exact: { size: 1, rate: 0.0178, patience: 300 } } },
    "100000x20": { descent: { rough: 0.133, exact: 0.133 }, batches: { rough: { size: 16, rate: 0.075, patience: 100 }, exact: { size: 1, rate: 0.0178, patience: 300 } } },
    "2000x20": { descent: { rough: 0.126, exact: 0.126 }, batches: { rough: { size: 4, rate: 0.075, patience: 100 }, exact: { size: 1, rate: 0.0178, patience: 300 } } },
    "2000x100": { descent: { rough: 0.1, exact: 0.1 }, batches: { rough: { size: 2, rate: 0.0178, patience: 300 }, exact: { size: 8, rate: 0.0316, patience: 300 } } },
    "2000x500": { descent: { rough: 0.0944, exact: 0.0944 }, batches: { rough: { size: 8, rate: 0.0133, patience: 900 }, exact: { size: 1, rate: 0.001, patience: Infinity } } },
  },
};
