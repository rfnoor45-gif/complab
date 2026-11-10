import 'package:computer_learning_platform/features/labs/cpu_sim.dart';
import 'package:computer_learning_platform/features/labs/logic_sim.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('CPU cycle follows the book: T0..T5 for ADD A,B', () {
    var s = CpuState.initial();
    s = s.step(); // T0
    expect(s.mar, 201);
    s = s.step(); // T1
    expect(s.pc, 202);
    expect(s.mbr, 'ADD A,B');
    s = s.step(); // T2
    expect(s.ir, 'ADD A,B');
    expect(s.a, 4);
    s = s.step().step(); // T3, T4: no register change
    expect(s.a, 4);
    s = s.step(); // T5
    expect(s.a, 7);
    expect(s.finished, true);
    expect(s.step().a, 7); // does not run past the end
  });

  test('truth tables match the book definitions', () {
    String t(String g, int n) => truthTable(g, n).map((r) => r.out ? '1' : '0').join();
    expect(t('NOT', 1), '10');
    expect(t('AND', 2), '0001');
    expect(t('OR', 2), '0111');
    expect(t('XOR', 2), '0110');
    expect(t('NOR', 2), '1000');
    expect(t('NAND', 2), '1110');
    expect(t('XNOR', 2), '1001');
  });

  test('NAND/NOR are the negations of AND/OR; XNOR of XOR', () {
    for (final r in truthTable('AND', 2)) {
      expect(evalGate('NAND', r.inputs), !r.out);
    }
    for (final r in truthTable('OR', 2)) {
      expect(evalGate('NOR', r.inputs), !r.out);
    }
    for (final r in truthTable('XOR', 2)) {
      expect(evalGate('XNOR', r.inputs), !r.out);
    }
  });
}
