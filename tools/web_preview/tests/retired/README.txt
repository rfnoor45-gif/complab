Retired browser tests: they drive UI that later versions replaced, so their selectors no longer exist.
  a2, a5, a9  old assistant panel (#asq, .companion, #l3d-chat .l3d-msg)  -> replaced by the full-page chat (chatui.js).
              Covered now by: x1.js, w1.js, ai1.js, srv1.mjs (server), and the unit tests grounding/answer_flow/chat_support.
  a3, u1, u2  old teardown toggle #l3d-td                                -> replaced by #l3d-td-in / #l3d-td-out. Covered by t7.js, case1.js.
  a8, v1, v1s older profile / reader screens                             -> covered by pf1.js, y1.js, v2.js, p1.js.
They are kept for reference only and are not part of tests/SUITE.txt.
