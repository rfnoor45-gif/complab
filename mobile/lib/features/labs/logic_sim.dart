/// Boolean definitions of the seven gates in "التصميم المنطقي" ch.1. Truth tables are computed from these.
bool evalGate(String id, List<bool> x) {
  switch (id) {
    case 'NOT':
      return !x[0];
    case 'AND':
      return x.every((v) => v);
    case 'OR':
      return x.any((v) => v);
    case 'XOR':
      return x[0] != x[1];
    case 'NOR':
      return !x.any((v) => v);
    case 'NAND':
      return !x.every((v) => v);
    case 'XNOR':
      return x[0] == x[1];
  }
  throw ArgumentError('unknown gate $id');
}

/// Rows of (inputs, output) for all input combinations, in binary counting order (00,01,10,11).
List<({List<bool> inputs, bool out})> truthTable(String id, int inputs) {
  final rows = <({List<bool> inputs, bool out})>[];
  for (var n = 0; n < (1 << inputs); n++) {
    final ins = List<bool>.generate(inputs, (i) => ((n >> (inputs - 1 - i)) & 1) == 1);
    rows.add((inputs: ins, out: evalGate(id, ins)));
  }
  return rows;
}
