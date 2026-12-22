// Blockly normally edits names inline. Use a specific title when it opens
// the prompt editor instead, leaving the procedure rename validator in charge.
const promptFunctionName = function () {
  const block = this.getSourceBlock();
  const name = this.getText();
  const initialName = block.type === 'procedures_defreturn'
    ? Blockly.Msg.PROCEDURES_DEFRETURN_PROCEDURE : Blockly.Msg.PROCEDURES_DEFNORETURN_PROCEDURE;
  const isNew = !name || name === Blockly.Procedures.findLegalName(initialName, block);
  showTextPrompt(isNew ? "New Function" : "Rename Function",
    isNew ? "Function name" : "New function name", isNew ? "Create" : "Rename", name, value => {
      if (value?.trim()) this.setValue(value);
    });
};

Blockly.Blocks['procedures_defnoreturn'].init_base = Blockly.Blocks['procedures_defnoreturn'].init;
Blockly.Blocks['procedures_defnoreturn'].init = function () {
  (Blockly.Blocks['procedures_defnoreturn'].init_base.bind(this))();
  this.getField("NAME").showPromptEditor_ = promptFunctionName;
  this.setColour("#17A589");
};

Blockly.Blocks['procedures_defreturn'].init_base = Blockly.Blocks['procedures_defreturn'].init;
Blockly.Blocks['procedures_defreturn'].init = function () {
  (Blockly.Blocks['procedures_defreturn'].init_base.bind(this))();
  this.getField("NAME").showPromptEditor_ = promptFunctionName;
  this.setColour("#17A589");
};

Blockly.Blocks['procedures_mutatorcontainer'].init_base = Blockly.Blocks['procedures_mutatorcontainer'].init;
Blockly.Blocks['procedures_mutatorcontainer'].init = function () {
  (Blockly.Blocks['procedures_mutatorcontainer'].init_base.bind(this))();
  this.setColour("#17A589");
};

Blockly.Blocks['procedures_mutatorarg'].init_base = Blockly.Blocks['procedures_mutatorarg'].init;
Blockly.Blocks['procedures_mutatorarg'].init = function () {
  (Blockly.Blocks['procedures_mutatorarg'].init_base.bind(this))();
  this.setColour("#17A589");
};

Blockly.Blocks['procedures_callnoreturn'].init_base = Blockly.Blocks['procedures_callnoreturn'].init;
Blockly.Blocks['procedures_callnoreturn'].init = function () {
  (Blockly.Blocks['procedures_callnoreturn'].init_base.bind(this))();
  this.setColour("#17A589");
};

Blockly.Blocks['procedures_callreturn'].init_base = Blockly.Blocks['procedures_callreturn'].init;
Blockly.Blocks['procedures_callreturn'].init = function () {
  (Blockly.Blocks['procedures_callreturn'].init_base.bind(this))();
  this.setColour("#17A589");
};

Blockly.Blocks['procedures_ifreturn'].init_base = Blockly.Blocks['procedures_ifreturn'].init;
Blockly.Blocks['procedures_ifreturn'].init = function () {
  (Blockly.Blocks['procedures_ifreturn'].init_base.bind(this))();
  this.setColour("#17A589");
};
