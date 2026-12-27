async function startPlugin() {
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// public/vendor/katex/katex.mjs
function getImplicitDefault(type) {
  if (typeof type !== "string") {
    return type.enum[0];
  }
  switch (type) {
    case "boolean":
      return false;
    case "string":
      return "";
    case "number":
      return 0;
    case "object":
      return {};
    default:
      throw new Error("Unexpected schema type; settings must declare an explicit default.");
  }
}
function getDefaultValue(schema) {
  if (schema.default !== void 0) {
    return schema.default;
  }
  var type = Array.isArray(schema.type) ? schema.type[0] : schema.type;
  return getImplicitDefault(type);
}
function applySetting(target, prop, options, schema) {
  var optionValue = options[prop];
  target[prop] = optionValue !== void 0 ? schema.processor ? schema.processor(optionValue) : optionValue : getDefaultValue(schema);
}
function scriptFromCodepoint(codepoint) {
  for (var i2 = 0; i2 < scriptData.length; i2++) {
    var script2 = scriptData[i2];
    for (var _i6 = 0; _i6 < script2.blocks.length; _i6++) {
      var block = script2.blocks[_i6];
      if (codepoint >= block[0] && codepoint <= block[1]) {
        return script2.name;
      }
    }
  }
  return null;
}
function supportedCodepoint(codepoint) {
  for (var i2 = 0; i2 < allBlocks.length; i2 += 2) {
    if (codepoint >= allBlocks[i2] && codepoint <= allBlocks[i2 + 1]) {
      return true;
    }
  }
  return false;
}
function isMathDomNode(node2) {
  return "toText" in node2;
}
function assertSymbolDomNode(group) {
  if (group instanceof SymbolNode) {
    return group;
  } else {
    throw new Error("Expected symbolNode but got " + String(group) + ".");
  }
}
function assertSpan(group) {
  if (group instanceof Span) {
    return group;
  } else {
    throw new Error("Expected span<HtmlDomNode> but got " + String(group) + ".");
  }
}
function setFontMetrics(fontName, metrics) {
  fontMetricsData[fontName] = metrics;
}
function getCharacterMetrics(character, font, mode) {
  if (!fontMetricsData[font]) {
    throw new Error("Font metrics not found for font: " + font + ".");
  }
  var ch2 = character.charCodeAt(0);
  var metrics = fontMetricsData[font][ch2];
  if (!metrics && character[0] in extraCharacterMap) {
    ch2 = extraCharacterMap[character[0]].charCodeAt(0);
    metrics = fontMetricsData[font][ch2];
  }
  if (!metrics && mode === "text") {
    if (supportedCodepoint(ch2)) {
      metrics = fontMetricsData[font][77];
    }
  }
  if (metrics) {
    return {
      depth: metrics[0],
      height: metrics[1],
      italic: metrics[2],
      skew: metrics[3],
      width: metrics[4]
    };
  }
}
function getGlobalMetrics(size) {
  var sizeIndex;
  if (size >= 5) {
    sizeIndex = 0;
  } else if (size >= 3) {
    sizeIndex = 1;
  } else {
    sizeIndex = 2;
  }
  if (!fontMetricsBySizeIndex[sizeIndex]) {
    var metrics = fontMetricsBySizeIndex[sizeIndex] = {
      cssEmPerMu: sigmasAndXis.quad[sizeIndex] / 18
    };
    for (var key2 in sigmasAndXis) {
      if (sigmasAndXis.hasOwnProperty(key2)) {
        metrics[key2] = sigmasAndXis[key2][sizeIndex];
      }
    }
  }
  return fontMetricsBySizeIndex[sizeIndex];
}
function defineSymbol(mode, font, group, replace, name, acceptUnicodeChar) {
  symbols[mode][name] = {
    font,
    group,
    replace
  };
  if (acceptUnicodeChar && replace) {
    symbols[mode][replace] = symbols[mode][name];
  }
}
function defineFunction(_ref) {
  var {
    type,
    names,
    props,
    handler,
    htmlBuilder: htmlBuilder3,
    mathmlBuilder: mathmlBuilder3
  } = _ref;
  var data = {
    type,
    numArgs: props.numArgs,
    argTypes: props.argTypes,
    allowedInArgument: !!props.allowedInArgument,
    allowedInText: !!props.allowedInText,
    allowedInMath: props.allowedInMath === void 0 ? true : props.allowedInMath,
    numOptionalArgs: props.numOptionalArgs || 0,
    infix: !!props.infix,
    primitive: !!props.primitive,
    handler
  };
  for (var i2 = 0; i2 < names.length; ++i2) {
    _functions[names[i2]] = data;
  }
  if (type) {
    if (htmlBuilder3) {
      _htmlGroupBuilders[type] = htmlBuilder3;
    }
    if (mathmlBuilder3) {
      _mathmlGroupBuilders[type] = mathmlBuilder3;
    }
  }
}
function defineFunctionBuilders(_ref2) {
  var {
    type,
    htmlBuilder: htmlBuilder3,
    mathmlBuilder: mathmlBuilder3
  } = _ref2;
  defineFunction({
    type,
    names: [],
    props: {
      numArgs: 0
    },
    handler() {
      throw new Error("Should never be called.");
    },
    htmlBuilder: htmlBuilder3,
    mathmlBuilder: mathmlBuilder3
  });
}
function buildHTMLUnbreakable(children, options) {
  var body = makeSpan(["base"], children, options);
  var strut = makeSpan(["strut"]);
  strut.style.height = makeEm(body.height + body.depth);
  if (body.depth) {
    strut.style.verticalAlign = makeEm(-body.depth);
  }
  body.children.unshift(strut);
  return body;
}
function buildHTML(tree, options) {
  var tag = null;
  if (tree.length === 1 && tree[0].type === "tag") {
    tag = tree[0].tag;
    tree = tree[0].body;
  }
  var expression = buildExpression$1(tree, options, "root");
  var eqnNum;
  if (expression.length === 2 && expression[1].hasClass("tag")) {
    eqnNum = expression.pop();
  }
  var children = [];
  var parts = [];
  for (var i2 = 0; i2 < expression.length; i2++) {
    parts.push(expression[i2]);
    if (expression[i2].hasClass("mbin") || expression[i2].hasClass("mrel") || expression[i2].hasClass("allowbreak")) {
      var nobreak = false;
      while (i2 < expression.length - 1 && expression[i2 + 1].hasClass("mspace") && !expression[i2 + 1].hasClass("newline")) {
        i2++;
        parts.push(expression[i2]);
        if (expression[i2].hasClass("nobreak")) {
          nobreak = true;
        }
      }
      if (!nobreak) {
        children.push(buildHTMLUnbreakable(parts, options));
        parts = [];
      }
    } else if (expression[i2].hasClass("newline")) {
      parts.pop();
      if (parts.length > 0) {
        children.push(buildHTMLUnbreakable(parts, options));
        parts = [];
      }
      children.push(expression[i2]);
    }
  }
  if (parts.length > 0) {
    children.push(buildHTMLUnbreakable(parts, options));
  }
  var tagChild;
  if (tag) {
    tagChild = buildHTMLUnbreakable(buildExpression$1(tag, options, true), options);
    tagChild.classes = ["tag"];
    children.push(tagChild);
  } else if (eqnNum) {
    children.push(eqnNum);
  }
  var htmlNode = makeSpan(["katex-html"], children);
  htmlNode.setAttribute("aria-hidden", "true");
  if (tagChild) {
    var strut = tagChild.children[0];
    strut.style.height = makeEm(htmlNode.height + htmlNode.depth);
    if (htmlNode.depth) {
      strut.style.verticalAlign = makeEm(-htmlNode.depth);
    }
  }
  return htmlNode;
}
function newDocumentFragment(children) {
  return new DocumentFragment(children);
}
function isNumberPunctuation(group) {
  if (!group) {
    return false;
  }
  if (group.type === "mi" && group.children.length === 1) {
    var child = group.children[0];
    return child instanceof TextNode && child.text === ".";
  } else if (group.type === "mo" && group.children.length === 1 && group.getAttribute("separator") === "true" && group.getAttribute("lspace") === "0em" && group.getAttribute("rspace") === "0em") {
    var _child = group.children[0];
    return _child instanceof TextNode && _child.text === ",";
  } else {
    return false;
  }
}
function buildMathML(tree, texExpression, options, isDisplayMode, forMathmlOnly) {
  var expression = buildExpression2(tree, options);
  var wrapper;
  if (expression.length === 1 && expression[0] instanceof MathNode && rowLikeTypes.has(expression[0].type)) {
    wrapper = expression[0];
  } else {
    wrapper = new MathNode("mrow", expression);
  }
  var annotation = new MathNode("annotation", [new TextNode(texExpression)]);
  annotation.setAttribute("encoding", "application/x-tex");
  var semantics = new MathNode("semantics", [wrapper, annotation]);
  var math2 = new MathNode("math", [semantics]);
  math2.setAttribute("xmlns", "http://www.w3.org/1998/Math/MathML");
  if (isDisplayMode) {
    math2.setAttribute("display", "block");
  }
  var wrapperClass = forMathmlOnly ? "katex" : "katex-mathml";
  return makeSpan([wrapperClass], [math2]);
}
function isAtom(value) {
  return value in ATOMS;
}
function assertNodeType(node2, type) {
  if (!node2 || node2.type !== type) {
    throw new Error("Expected node of type " + type + ", but got " + (node2 ? "node of type " + node2.type : String(node2)));
  }
  return node2;
}
function assertSymbolNodeType(node2) {
  var typedNode = checkSymbolNodeType(node2);
  if (!typedNode) {
    throw new Error("Expected node of symbol group type, but got " + (node2 ? "node of type " + node2.type : String(node2)));
  }
  return typedNode;
}
function checkSymbolNodeType(node2) {
  if (node2 && (node2.type === "atom" || NON_ATOMS.hasOwnProperty(node2.type))) {
    return node2;
  }
  return null;
}
function htmlBuilder$9(group, options) {
  var elements = buildExpression$1(group.body, options, true);
  return makeSpan([group.mclass], elements, options);
}
function mathmlBuilder$8(group, options) {
  var node2;
  var inner2 = buildExpression2(group.body, options);
  if (group.mclass === "minner") {
    node2 = new MathNode("mpadded", inner2);
  } else if (group.mclass === "mord") {
    if (group.isCharacterBox) {
      node2 = inner2[0];
      node2.type = "mi";
    } else {
      node2 = new MathNode("mi", inner2);
    }
  } else {
    if (group.isCharacterBox) {
      node2 = inner2[0];
      node2.type = "mo";
    } else {
      node2 = new MathNode("mo", inner2);
    }
    if (group.mclass === "mbin") {
      node2.attributes.lspace = "0.22em";
      node2.attributes.rspace = "0.22em";
    } else if (group.mclass === "mpunct") {
      node2.attributes.lspace = "0em";
      node2.attributes.rspace = "0.17em";
    } else if (group.mclass === "mopen" || group.mclass === "mclose") {
      node2.attributes.lspace = "0em";
      node2.attributes.rspace = "0em";
    } else if (group.mclass === "minner") {
      node2.attributes.lspace = "0.0556em";
      node2.attributes.width = "+0.1111em";
    }
  }
  return node2;
}
function cdArrow(arrowChar, labels2, parser) {
  var funcName = cdArrowFunctionName[arrowChar];
  switch (funcName) {
    case "\\\\cdrightarrow":
    case "\\\\cdleftarrow":
      return parser.callFunction(funcName, [labels2[0]], [labels2[1]]);
    case "\\uparrow":
    case "\\downarrow": {
      var leftLabel = parser.callFunction("\\\\cdleft", [labels2[0]], []);
      var bareArrow = {
        type: "atom",
        text: funcName,
        mode: "math",
        family: "rel"
      };
      var sizedArrow = parser.callFunction("\\Big", [bareArrow], []);
      var rightLabel = parser.callFunction("\\\\cdright", [labels2[1]], []);
      var arrowGroup = {
        type: "ordgroup",
        mode: "math",
        body: [leftLabel, sizedArrow, rightLabel]
      };
      return parser.callFunction("\\\\cdparent", [arrowGroup], []);
    }
    case "\\\\cdlongequal":
      return parser.callFunction("\\\\cdlongequal", [], []);
    case "\\Vert": {
      var arrow = {
        type: "textord",
        text: "\\Vert",
        mode: "math"
      };
      return parser.callFunction("\\Big", [arrow], []);
    }
    default:
      return {
        type: "textord",
        text: " ",
        mode: "math"
      };
  }
}
function parseCD(parser) {
  var parsedRows = [];
  parser.gullet.beginGroup();
  parser.gullet.macros.set("\\cr", "\\\\\\relax");
  parser.gullet.beginGroup();
  while (true) {
    parsedRows.push(parser.parseExpression(false, "\\\\"));
    parser.gullet.endGroup();
    parser.gullet.beginGroup();
    var next = parser.fetch().text;
    if (next === "&" || next === "\\\\") {
      parser.consume();
    } else if (next === "\\end") {
      if (parsedRows[parsedRows.length - 1].length === 0) {
        parsedRows.pop();
      }
      break;
    } else {
      throw new ParseError("Expected \\\\ or \\cr or \\end", parser.nextToken);
    }
  }
  var row = [];
  var body = [row];
  for (var i2 = 0; i2 < parsedRows.length; i2++) {
    var rowNodes = parsedRows[i2];
    var cell = newCell();
    for (var j2 = 0; j2 < rowNodes.length; j2++) {
      if (!isStartOfArrow(rowNodes[j2])) {
        cell.body.push(rowNodes[j2]);
      } else {
        row.push(cell);
        j2 += 1;
        var arrowChar = assertSymbolNodeType(rowNodes[j2]).text;
        var labels2 = new Array(2);
        labels2[0] = {
          type: "ordgroup",
          mode: "math",
          body: []
        };
        labels2[1] = {
          type: "ordgroup",
          mode: "math",
          body: []
        };
        if ("=|.".includes(arrowChar)) ;
        else if ("<>AV".includes(arrowChar)) {
          for (var labelNum = 0; labelNum < 2; labelNum++) {
            var inLabel = true;
            for (var k2 = j2 + 1; k2 < rowNodes.length; k2++) {
              if (isLabelEnd(rowNodes[k2], arrowChar)) {
                inLabel = false;
                j2 = k2;
                break;
              }
              if (isStartOfArrow(rowNodes[k2])) {
                throw new ParseError("Missing a " + arrowChar + " character to complete a CD arrow.", rowNodes[k2]);
              }
              labels2[labelNum].body.push(rowNodes[k2]);
            }
            if (inLabel) {
              throw new ParseError("Missing a " + arrowChar + " character to complete a CD arrow.", rowNodes[j2]);
            }
          }
        } else {
          throw new ParseError('Expected one of "<>AV=|." after @', rowNodes[j2]);
        }
        var arrow = cdArrow(arrowChar, labels2, parser);
        var wrappedArrow = {
          type: "styling",
          body: [arrow],
          mode: "math",
          style: "display",
          // CD is always displaystyle.
          resetFont: true
        };
        row.push(wrappedArrow);
        cell = newCell();
      }
    }
    if (i2 % 2 === 0) {
      row.push(cell);
    } else {
      row.shift();
    }
    row = [];
    body.push(row);
  }
  parser.gullet.endGroup();
  parser.gullet.endGroup();
  var cols = new Array(body[0].length).fill({
    type: "align",
    align: "c",
    pregap: 0.25,
    // CD package sets \enskip between columns.
    postgap: 0.25
    // So pre and post each get half an \enskip, i.e. 0.25em.
  });
  return {
    type: "array",
    mode: "math",
    body,
    arraystretch: 1,
    addJot: true,
    rowGaps: [null],
    cols,
    colSeparationType: "CD",
    hLinesBeforeRow: new Array(body.length + 1).fill([])
  };
}
function isMiddleDelimNode(node2) {
  return "isMiddle" in node2;
}
function checkDelimiter(delim, context) {
  var symDelim = checkSymbolNodeType(delim);
  if (symDelim && delimiters.has(symDelim.text)) {
    return symDelim;
  } else if (symDelim) {
    throw new ParseError("Invalid delimiter '" + symDelim.text + "' after '" + context.funcName + "'", delim);
  } else {
    throw new ParseError("Invalid delimiter type '" + delim.type + "'", delim);
  }
}
function assertParsed(group) {
  if (!group.body) {
    throw new Error("Bug: The leftright ParseNode wasn't fully parsed.");
  }
}
function defineEnvironment(_ref) {
  var {
    type,
    names,
    props,
    handler,
    htmlBuilder: htmlBuilder3,
    mathmlBuilder: mathmlBuilder3
  } = _ref;
  var data = {
    type,
    numArgs: props.numArgs || 0,
    allowedInText: false,
    numOptionalArgs: 0,
    handler
  };
  for (var i2 = 0; i2 < names.length; ++i2) {
    _environments[names[i2]] = data;
  }
  if (htmlBuilder3) {
    _htmlGroupBuilders[type] = htmlBuilder3;
  }
  if (mathmlBuilder3) {
    _mathmlGroupBuilders[type] = mathmlBuilder3;
  }
}
function defineMacro(name, body) {
  _macros[name] = body;
}
function getHLines(parser) {
  var hlineInfo = [];
  parser.consumeSpaces();
  var nxt = parser.fetch().text;
  if (nxt === "\\relax") {
    parser.consume();
    parser.consumeSpaces();
    nxt = parser.fetch().text;
  }
  while (nxt === "\\hline" || nxt === "\\hdashline") {
    parser.consume();
    hlineInfo.push(nxt === "\\hdashline");
    parser.consumeSpaces();
    nxt = parser.fetch().text;
  }
  return hlineInfo;
}
function getAutoTag(name) {
  if (!name.includes("ed")) {
    return !name.includes("*");
  }
}
function parseArray(parser, _ref, style) {
  var {
    hskipBeforeAndAfter,
    addJot,
    cols,
    arraystretch,
    colSeparationType,
    autoTag,
    singleRow,
    emptySingleRow,
    maxNumCols,
    leqno
  } = _ref;
  parser.gullet.beginGroup();
  if (!singleRow) {
    parser.gullet.macros.set("\\cr", "\\\\\\relax");
  }
  if (!arraystretch) {
    var stretch = parser.gullet.expandMacroAsText("\\arraystretch");
    if (stretch == null) {
      arraystretch = 1;
    } else {
      arraystretch = parseFloat(stretch);
      if (!arraystretch || arraystretch < 0) {
        throw new ParseError("Invalid \\arraystretch: " + stretch);
      }
    }
  }
  parser.gullet.beginGroup();
  var row = [];
  var body = [row];
  var rowGaps = [];
  var hLinesBeforeRow = [];
  var tags = autoTag != null ? [] : void 0;
  function beginRow() {
    if (autoTag) {
      parser.gullet.macros.set("\\@eqnsw", "1", true);
    }
  }
  function endRow() {
    if (tags) {
      if (parser.gullet.macros.get("\\df@tag")) {
        tags.push(parser.subparse([new Token("\\df@tag")]));
        parser.gullet.macros.set("\\df@tag", void 0, true);
      } else {
        tags.push(Boolean(autoTag) && parser.gullet.macros.get("\\@eqnsw") === "1");
      }
    }
  }
  beginRow();
  hLinesBeforeRow.push(getHLines(parser));
  while (true) {
    var cellBody = parser.parseExpression(false, singleRow ? "\\end" : "\\\\");
    parser.gullet.endGroup();
    parser.gullet.beginGroup();
    var cell = {
      type: "ordgroup",
      mode: parser.mode,
      body: cellBody
    };
    if (style) {
      cell = {
        type: "styling",
        mode: parser.mode,
        style,
        resetFont: true,
        body: [cell]
      };
    }
    row.push(cell);
    var next = parser.fetch().text;
    if (next === "&") {
      if (maxNumCols && row.length === maxNumCols) {
        if (singleRow || colSeparationType) {
          throw new ParseError("Too many tab characters: &", parser.nextToken);
        } else {
          parser.settings.reportNonstrict("textEnv", "Too few columns specified in the {array} column argument.");
        }
      }
      parser.consume();
    } else if (next === "\\end") {
      endRow();
      if (row.length === 1 && cell.type === "styling" && cell.body.length === 1 && cell.body[0].type === "ordgroup" && cell.body[0].body.length === 0 && (body.length > 1 || !emptySingleRow)) {
        body.pop();
      }
      if (hLinesBeforeRow.length < body.length + 1) {
        hLinesBeforeRow.push([]);
      }
      break;
    } else if (next === "\\\\") {
      parser.consume();
      var size = void 0;
      if (parser.gullet.future().text !== " ") {
        size = parser.parseSizeGroup(true);
      }
      rowGaps.push(size ? size.value : null);
      endRow();
      hLinesBeforeRow.push(getHLines(parser));
      row = [];
      body.push(row);
      beginRow();
    } else {
      throw new ParseError("Expected & or \\\\ or \\cr or \\end", parser.nextToken);
    }
  }
  parser.gullet.endGroup();
  parser.gullet.endGroup();
  return {
    type: "array",
    mode: parser.mode,
    addJot,
    arraystretch,
    body,
    cols,
    rowGaps,
    hskipBeforeAndAfter,
    hLinesBeforeRow,
    colSeparationType,
    tags,
    leqno
  };
}
function dCellStyle(envName) {
  if (envName.slice(0, 1) === "d") {
    return "display";
  } else {
    return "text";
  }
}
function sizingGroup(value, options, baseOptions) {
  var inner2 = buildExpression$1(value, options, false);
  var multiplier = options.sizeMultiplier / baseOptions.sizeMultiplier;
  for (var i2 = 0; i2 < inner2.length; i2++) {
    var pos = inner2[i2].classes.indexOf("sizing");
    if (pos < 0) {
      Array.prototype.push.apply(inner2[i2].classes, options.sizingClasses(baseOptions));
    } else if (inner2[i2].classes[pos + 1] === "reset-size" + options.size) {
      inner2[i2].classes[pos + 1] = "reset-size" + baseOptions.size;
    }
    inner2[i2].height *= multiplier;
    inner2[i2].depth *= multiplier;
  }
  return makeFragment(inner2);
}
function isStyleStr(s) {
  return s in styleMap;
}
var ParseError, uppercase, hyphenate, ESCAPE_LOOKUP, ESCAPE_REGEX, escape, getBaseElem, characterNodesTypes, isCharacterBox, protocolFromUrl, SETTINGS_SCHEMA, Settings, Style, D, Dc, T, Tc, S, Sc, SS, SSc, styles, sup, sub, fracNum, fracDen, cramp, text$1, Style$1, scriptData, allBlocks, doubleBrushStroke, hLinePad, sqrtMain, sqrtSize1, sqrtSize2, sqrtSize3, sqrtSize4, phasePath, sqrtTall, sqrtPath, innerPath, path, tallDelim, DocumentFragment, ptPerUnit, relativeUnit, validUnit, calculateSize, makeEm, createClass, cssStyleToString, initNode, toNode, invalidAttributeNameRegex, toMarkup, Span, Anchor, Img, iCombinations, SymbolNode, SvgNode, PathNode, LineNode, hasHtmlDomChildren, fontMetricsData, sigmasAndXis, extraCharacterMap, fontMetricsBySizeIndex, symbols, math, text, main, ams, accent, bin, close, inner, mathord, op, open, punct, rel, spacing, textord, ligatures, mathTextSymbols, ch, i, textSymbols, _ch, _i, letters, _ch2, _i2, wideChar, _ch3, _i3, _ch4, _i4, extraLatin, _ch5, _i5, boldUpright, italic, boldItalic, script, noFont, fraktur, doubleStruck, boldFraktur, sansSerif, boldSansSerif, italicSansSerif, monospace, wideLatinLetterData, wideNumeralData, wideCharacterFont, lookupSymbol, makeSymbol, mathsym, boldSymbol, makeOrd, canCombine, tryCombineChars, sizeElementFromChildren, makeSpan, makeSvgSpan, makeLineSpan, makeAnchor, makeFragment, wrapFragment, getVListChildrenAndDepth, makeVList, makeGlue, retrieveTextFontName, fontMap, svgData, staticSvg, thinspace, mediumspace, thickspace, spacings, tightSpacings, _functions, _htmlGroupBuilders, _mathmlGroupBuilders, normalizeArgument, ordargument, binLeftCanceller, binRightCanceller, styleMap$1, DomEnum, buildExpression$1, _traverseNonSpaceNodes, checkPartialGroup, _getOutermostNode, getTypeOfDomTree, makeNullDelimiter, buildGroup$1, MathNode, TextNode, SpaceNode, noVariantSymbols, rowLikeTypes, makeText, makeRow, mathFontVariants, getVariant, buildExpression2, buildExpressionRow, buildGroup2, sizeStyleMap, sizeMultipliers, sizeAtStyle, Options, optionsFromSettings, displayWrap, buildTree, buildHTMLTree, stretchyCodePoint, stretchyMathML, katexImagesData, wideAccentLabels, stretchySvg, stretchyEnclose, ATOMS, NON_ATOMS, getBaseSymbol, htmlBuilder$a, mathmlBuilder$9, NON_STRETCHY_ACCENT_REGEX, paddedNode, binrelClass, cdArrowFunctionName, newCell, isStartOfArrow, isLabelEnd, htmlBuilder$8, mathmlBuilder$7, globalMap, checkControlSequence, getRHS, letCommand, getMetrics, styleWrap, centerSpan, makeSmallDelim, mathrmSize, makeLargeDelim, makeGlyphSpan, makeInner, lapInEms, lap, verts, doubleVerts, makeStackedDelim, vbPad, emPad, sqrtSvg, makeSqrtImage, stackLargeDelimiters, stackAlwaysDelimiters, stackNeverDelimiters, sizeToMaxHeight, makeSizedDelim, stackNeverDelimiterSequence, stackAlwaysDelimiterSequence, stackLargeDelimiterSequence, delimTypeToFont, traverseSequence, makeCustomSizedDelim, makeLeftRightDelim, delimiterSizes, delimiters, htmlBuilder$7, mathmlBuilder$6, _environments, _macros, SourceLocation, Token, validateAmsEnvironmentContext, gatherEnvironments, htmlBuilder$6, alignMap, mathmlBuilder$5, alignedHandler, environments, htmlBuilder$5, mathmlBuilder$4, fontAliases, htmlBuilder$4, mathmlBuilder$3, wrapWithStyle, stylArray, delimFromValue, htmlBuilder$3, mathmlBuilder$2, sizeData, chooseMathStyle, assembleSupSub, noSuccessor, htmlBuilder$2, mathmlBuilder$1, singleCharBigOps, singleCharIntegrals, htmlBuilder$1, mathmlBuilder2, sizeFuncs, htmlBuilder2, styleMap, htmlBuilderDelegate, defaultVariant, cssSpace, regularSpace, pad, textFontFamilies, textFontWeights, textFontShapes, optionsWithFont, makeVerb, functions, spaceRegexString, controlWordRegexString, controlSymbolRegexString, controlWordWhitespaceRegexString, controlSpaceRegexString, combiningDiacriticalMarkString, combiningDiacriticalMarksEndRegex, tokenRegexString, Lexer, Namespace, macros, digitToNumber, newcommand, dotsByToken, dotsbGroups, spaceAfterDots, latexRaiseA, braketHelper, implicitCommands, MacroExpander, unicodeSubRegEx, uSubsAndSups, unicodeAccents, unicodeSymbols, Parser, parseTree, render, renderToString, generateParseTree, renderError, renderToDomTree, renderToHTMLTree, version, __domTree, katex;
var init_katex = __esm({
  "public/vendor/katex/katex.mjs"() {
    "use strict";
    ParseError = class _ParseError extends Error {
      // The underlying error message without any context added.
      constructor(message2, token) {
        var error = "KaTeX parse error: " + message2;
        var start;
        var end;
        var loc = token && token.loc;
        if (loc && loc.start <= loc.end) {
          var input = loc.lexer.input;
          start = loc.start;
          end = loc.end;
          if (start === input.length) {
            error += " at end of input: ";
          } else {
            error += " at position " + (start + 1) + ": ";
          }
          var underlined = input.slice(start, end).replace(/[^]/g, "$&\u0332");
          var left;
          if (start > 15) {
            left = "\u2026" + input.slice(start - 15, start);
          } else {
            left = input.slice(0, start);
          }
          var right;
          if (end + 15 < input.length) {
            right = input.slice(end, end + 15) + "\u2026";
          } else {
            right = input.slice(end);
          }
          error += left + underlined + right;
        }
        super(error);
        this.name = "ParseError";
        this.position = void 0;
        this.length = void 0;
        this.rawMessage = void 0;
        Object.setPrototypeOf(this, _ParseError.prototype);
        this.position = start;
        if (start != null && end != null) {
          this.length = end - start;
        }
        this.rawMessage = message2;
      }
    };
    uppercase = /([A-Z])/g;
    hyphenate = (str) => str.replace(uppercase, "-$1").toLowerCase();
    ESCAPE_LOOKUP = {
      "&": "&amp;",
      ">": "&gt;",
      "<": "&lt;",
      '"': "&quot;",
      "'": "&#x27;"
    };
    ESCAPE_REGEX = /[&><"']/g;
    escape = (text2) => String(text2).replace(ESCAPE_REGEX, (match) => ESCAPE_LOOKUP[match]);
    getBaseElem = (group) => {
      if (group.type === "ordgroup") {
        if (group.body.length === 1) {
          return getBaseElem(group.body[0]);
        } else {
          return group;
        }
      } else if (group.type === "color") {
        if (group.body.length === 1) {
          return getBaseElem(group.body[0]);
        } else {
          return group;
        }
      } else if (group.type === "font") {
        return getBaseElem(group.body);
      } else {
        return group;
      }
    };
    characterNodesTypes = /* @__PURE__ */ new Set(["mathord", "textord", "atom"]);
    isCharacterBox = (group) => characterNodesTypes.has(getBaseElem(group).type);
    protocolFromUrl = (url) => {
      var protocol = /^[\x00-\x20]*([^\\/#?]*?)(:|&#0*58|&#x0*3a|&colon)/i.exec(url);
      if (!protocol) {
        return "_relative";
      }
      if (protocol[2] !== ":") {
        return null;
      }
      if (!/^[a-zA-Z][a-zA-Z0-9+\-.]*$/.test(protocol[1])) {
        return null;
      }
      return protocol[1].toLowerCase();
    };
    SETTINGS_SCHEMA = {
      displayMode: {
        type: "boolean",
        description: "Render math in display mode, which puts the math in display style (so \\int and \\sum are large, for example), and centers the math on the page on its own line.",
        cli: "-d, --display-mode"
      },
      output: {
        type: {
          enum: ["htmlAndMathml", "html", "mathml"]
        },
        description: "Determines the markup language of the output.",
        cli: "-F, --format <type>"
      },
      leqno: {
        type: "boolean",
        description: "Render display math in leqno style (left-justified tags)."
      },
      fleqn: {
        type: "boolean",
        description: "Render display math flush left."
      },
      throwOnError: {
        type: "boolean",
        default: true,
        cli: "-t, --no-throw-on-error",
        cliDescription: "Render errors (in the color given by --error-color) instead of throwing a ParseError exception when encountering an error."
      },
      errorColor: {
        type: "string",
        default: "#cc0000",
        cli: "-c, --error-color <color>",
        cliDescription: "A color string given in the format 'rgb' or 'rrggbb' (no #). This option determines the color of errors rendered by the -t option.",
        cliProcessor: (color) => "#" + color
      },
      macros: {
        type: "object",
        cli: "-m, --macro <def>",
        cliDescription: "Define custom macro of the form '\\foo:expansion' (use multiple -m arguments for multiple macros).",
        cliDefault: [],
        cliProcessor: (def, defs) => {
          defs.push(def);
          return defs;
        }
      },
      minRuleThickness: {
        type: "number",
        description: "Specifies a minimum thickness, in ems, for fraction lines, `\\sqrt` top lines, `{array}` vertical lines, `\\hline`, `\\hdashline`, `\\underline`, `\\overline`, and the borders of `\\fbox`, `\\boxed`, and `\\fcolorbox`.",
        processor: (t) => Math.max(0, t),
        cli: "--min-rule-thickness <size>",
        cliProcessor: parseFloat
      },
      colorIsTextColor: {
        type: "boolean",
        description: "Makes \\color behave like LaTeX's 2-argument \\textcolor, instead of LaTeX's one-argument \\color mode change.",
        cli: "-b, --color-is-text-color"
      },
      strict: {
        type: [{
          enum: ["warn", "ignore", "error"]
        }, "boolean", "function"],
        description: "Turn on strict / LaTeX faithfulness mode, which throws an error if the input uses features that are not supported by LaTeX.",
        cli: "-S, --strict",
        cliDefault: false
      },
      trust: {
        type: ["boolean", "function"],
        description: "Trust the input, enabling all HTML features such as \\url.",
        cli: "-T, --trust"
      },
      maxSize: {
        type: "number",
        default: Infinity,
        description: "If non-zero, all user-specified sizes, e.g. in \\rule{500em}{500em}, will be capped to maxSize ems. Otherwise, elements and spaces can be arbitrarily large",
        processor: (s) => Math.max(0, s),
        cli: "-s, --max-size <n>",
        cliProcessor: parseInt
      },
      maxExpand: {
        type: "number",
        default: 1e3,
        description: "Limit the number of macro expansions to the specified number, to prevent e.g. infinite macro loops. If set to Infinity, the macro expander will try to fully expand as in LaTeX.",
        processor: (n) => Math.max(0, n),
        cli: "-e, --max-expand <n>",
        cliProcessor: (n) => n === "Infinity" ? Infinity : parseInt(n)
      },
      globalGroup: {
        type: "boolean",
        cli: false
      }
    };
    Settings = class {
      constructor(options) {
        if (options === void 0) {
          options = {};
        }
        this.displayMode = void 0;
        this.output = void 0;
        this.leqno = void 0;
        this.fleqn = void 0;
        this.throwOnError = void 0;
        this.errorColor = void 0;
        this.macros = void 0;
        this.minRuleThickness = void 0;
        this.colorIsTextColor = void 0;
        this.strict = void 0;
        this.trust = void 0;
        this.maxSize = void 0;
        this.maxExpand = void 0;
        this.globalGroup = void 0;
        options = options || {};
        for (var prop of Object.keys(SETTINGS_SCHEMA)) {
          var schema = SETTINGS_SCHEMA[prop];
          if (schema) {
            applySetting(this, prop, options, schema);
          }
        }
      }
      /**
       * Report nonstrict (non-LaTeX-compatible) input.
       * Can safely not be called if `this.strict` is false in JavaScript.
       */
      reportNonstrict(errorCode, errorMsg, token) {
        var strict = this.strict;
        if (typeof strict === "function") {
          strict = strict(errorCode, errorMsg, token);
        }
        if (!strict || strict === "ignore") {
          return;
        } else if (strict === true || strict === "error") {
          throw new ParseError("LaTeX-incompatible input and strict mode is set to 'error': " + (errorMsg + " [" + errorCode + "]"), token);
        } else if (strict === "warn") {
          typeof console !== "undefined" && console.warn("LaTeX-incompatible input and strict mode is set to 'warn': " + (errorMsg + " [" + errorCode + "]"));
        } else {
          typeof console !== "undefined" && console.warn("LaTeX-incompatible input and strict mode is set to " + ("unrecognized '" + strict + "': " + errorMsg + " [" + errorCode + "]"));
        }
      }
      /**
       * Check whether to apply strict (LaTeX-adhering) behavior for unusual
       * input (like `\\`).  Unlike `nonstrict`, will not throw an error;
       * instead, "error" translates to a return value of `true`, while "ignore"
       * translates to a return value of `false`.  May still print a warning:
       * "warn" prints a warning and returns `false`.
       * This is for the second category of `errorCode`s listed in the README.
       */
      useStrictBehavior(errorCode, errorMsg, token) {
        var strict = this.strict;
        if (typeof strict === "function") {
          try {
            strict = strict(errorCode, errorMsg, token);
          } catch (error) {
            strict = "error";
          }
        }
        if (!strict || strict === "ignore") {
          return false;
        } else if (strict === true || strict === "error") {
          return true;
        } else if (strict === "warn") {
          typeof console !== "undefined" && console.warn("LaTeX-incompatible input and strict mode is set to 'warn': " + (errorMsg + " [" + errorCode + "]"));
          return false;
        } else {
          typeof console !== "undefined" && console.warn("LaTeX-incompatible input and strict mode is set to " + ("unrecognized '" + strict + "': " + errorMsg + " [" + errorCode + "]"));
          return false;
        }
      }
      /**
       * Check whether to test potentially dangerous input, and return
       * `true` (trusted) or `false` (untrusted).  The sole argument `context`
       * should be an object with `command` field specifying the relevant LaTeX
       * command (as a string starting with `\`), and any other arguments, etc.
       * If `context` has a `url` field, a `protocol` field will automatically
       * get added by this function (changing the specified object).
       */
      isTrusted(context) {
        if ("url" in context && context.url && !context.protocol) {
          var protocol = protocolFromUrl(context.url);
          if (protocol == null) {
            return false;
          }
          context.protocol = protocol;
        }
        var trust = typeof this.trust === "function" ? this.trust(context) : this.trust;
        return Boolean(trust);
      }
    };
    Style = class {
      constructor(id, size, cramped) {
        this.id = void 0;
        this.size = void 0;
        this.cramped = void 0;
        this.id = id;
        this.size = size;
        this.cramped = cramped;
      }
      /**
       * Get the style of a superscript given a base in the current style.
       */
      sup() {
        return styles[sup[this.id]];
      }
      /**
       * Get the style of a subscript given a base in the current style.
       */
      sub() {
        return styles[sub[this.id]];
      }
      /**
       * Get the style of a fraction numerator given the fraction in the current
       * style.
       */
      fracNum() {
        return styles[fracNum[this.id]];
      }
      /**
       * Get the style of a fraction denominator given the fraction in the current
       * style.
       */
      fracDen() {
        return styles[fracDen[this.id]];
      }
      /**
       * Get the cramped version of a style (in particular, cramping a cramped style
       * doesn't change the style).
       */
      cramp() {
        return styles[cramp[this.id]];
      }
      /**
       * Get a text or display version of this style.
       */
      text() {
        return styles[text$1[this.id]];
      }
      /**
       * Return true if this style is tightly spaced (scriptstyle/scriptscriptstyle)
       */
      isTight() {
        return this.size >= 2;
      }
    };
    D = 0;
    Dc = 1;
    T = 2;
    Tc = 3;
    S = 4;
    Sc = 5;
    SS = 6;
    SSc = 7;
    styles = [new Style(D, 0, false), new Style(Dc, 0, true), new Style(T, 1, false), new Style(Tc, 1, true), new Style(S, 2, false), new Style(Sc, 2, true), new Style(SS, 3, false), new Style(SSc, 3, true)];
    sup = [S, Sc, S, Sc, SS, SSc, SS, SSc];
    sub = [Sc, Sc, Sc, Sc, SSc, SSc, SSc, SSc];
    fracNum = [T, Tc, S, Sc, SS, SSc, SS, SSc];
    fracDen = [Tc, Tc, Sc, Sc, SSc, SSc, SSc, SSc];
    cramp = [Dc, Dc, Tc, Tc, Sc, Sc, SSc, SSc];
    text$1 = [D, Dc, T, Tc, T, Tc, T, Tc];
    Style$1 = {
      DISPLAY: styles[D],
      TEXT: styles[T],
      SCRIPT: styles[S],
      SCRIPTSCRIPT: styles[SS]
    };
    scriptData = [{
      // Latin characters beyond the Latin-1 characters we have metrics for.
      // Needed for Czech, Hungarian and Turkish text, for example.
      name: "latin",
      blocks: [
        [256, 591],
        // Latin Extended-A and Latin Extended-B
        [768, 879]
        // Combining Diacritical marks
      ]
    }, {
      // The Cyrillic script used by Russian and related languages.
      // A Cyrillic subset used to be supported as explicitly defined
      // symbols in symbols.js
      name: "cyrillic",
      blocks: [[1024, 1279]]
    }, {
      // Armenian
      name: "armenian",
      blocks: [[1328, 1423]]
    }, {
      // The Brahmic scripts of South and Southeast Asia
      // Devanagari (0900–097F)
      // Bengali (0980–09FF)
      // Gurmukhi (0A00–0A7F)
      // Gujarati (0A80–0AFF)
      // Oriya (0B00–0B7F)
      // Tamil (0B80–0BFF)
      // Telugu (0C00–0C7F)
      // Kannada (0C80–0CFF)
      // Malayalam (0D00–0D7F)
      // Sinhala (0D80–0DFF)
      // Thai (0E00–0E7F)
      // Lao (0E80–0EFF)
      // Tibetan (0F00–0FFF)
      // Myanmar (1000–109F)
      name: "brahmic",
      blocks: [[2304, 4255]]
    }, {
      name: "georgian",
      blocks: [[4256, 4351]]
    }, {
      // Chinese and Japanese.
      // The "k" in cjk is for Korean, but we've separated Korean out
      name: "cjk",
      blocks: [
        [12288, 12543],
        // CJK symbols and punctuation, Hiragana, Katakana
        [19968, 40879],
        // CJK ideograms
        [65280, 65376]
        // Fullwidth punctuation
        // TODO: add halfwidth Katakana and Romanji glyphs
      ]
    }, {
      // Korean
      name: "hangul",
      blocks: [[44032, 55215]]
    }];
    allBlocks = [];
    scriptData.forEach((s) => s.blocks.forEach((b2) => allBlocks.push(...b2)));
    doubleBrushStroke = (svgPath) => svgPath + " " + svgPath;
    hLinePad = 80;
    sqrtMain = function sqrtMain2(extraVinculum, hLinePad2) {
      return "M95," + (622 + extraVinculum + hLinePad2) + "\nc-2.7,0,-7.17,-2.7,-13.5,-8c-5.8,-5.3,-9.5,-10,-9.5,-14\nc0,-2,0.3,-3.3,1,-4c1.3,-2.7,23.83,-20.7,67.5,-54\nc44.2,-33.3,65.8,-50.3,66.5,-51c1.3,-1.3,3,-2,5,-2c4.7,0,8.7,3.3,12,10\ns173,378,173,378c0.7,0,35.3,-71,104,-213c68.7,-142,137.5,-285,206.5,-429\nc69,-144,104.5,-217.7,106.5,-221\nl" + extraVinculum / 2.075 + " -" + extraVinculum + "\nc5.3,-9.3,12,-14,20,-14\nH400000v" + (40 + extraVinculum) + "H845.2724\ns-225.272,467,-225.272,467s-235,486,-235,486c-2.7,4.7,-9,7,-19,7\nc-6,0,-10,-1,-12,-3s-194,-422,-194,-422s-65,47,-65,47z\nM" + (834 + extraVinculum) + " " + hLinePad2 + "h400000v" + (40 + extraVinculum) + "h-400000z";
    };
    sqrtSize1 = function sqrtSize12(extraVinculum, hLinePad2) {
      return "M263," + (601 + extraVinculum + hLinePad2) + "c0.7,0,18,39.7,52,119\nc34,79.3,68.167,158.7,102.5,238c34.3,79.3,51.8,119.3,52.5,120\nc340,-704.7,510.7,-1060.3,512,-1067\nl" + extraVinculum / 2.084 + " -" + extraVinculum + "\nc4.7,-7.3,11,-11,19,-11\nH40000v" + (40 + extraVinculum) + "H1012.3\ns-271.3,567,-271.3,567c-38.7,80.7,-84,175,-136,283c-52,108,-89.167,185.3,-111.5,232\nc-22.3,46.7,-33.8,70.3,-34.5,71c-4.7,4.7,-12.3,7,-23,7s-12,-1,-12,-1\ns-109,-253,-109,-253c-72.7,-168,-109.3,-252,-110,-252c-10.7,8,-22,16.7,-34,26\nc-22,17.3,-33.3,26,-34,26s-26,-26,-26,-26s76,-59,76,-59s76,-60,76,-60z\nM" + (1001 + extraVinculum) + " " + hLinePad2 + "h400000v" + (40 + extraVinculum) + "h-400000z";
    };
    sqrtSize2 = function sqrtSize22(extraVinculum, hLinePad2) {
      return "M983 " + (10 + extraVinculum + hLinePad2) + "\nl" + extraVinculum / 3.13 + " -" + extraVinculum + "\nc4,-6.7,10,-10,18,-10 H400000v" + (40 + extraVinculum) + "\nH1013.1s-83.4,268,-264.1,840c-180.7,572,-277,876.3,-289,913c-4.7,4.7,-12.7,7,-24,7\ns-12,0,-12,0c-1.3,-3.3,-3.7,-11.7,-7,-25c-35.3,-125.3,-106.7,-373.3,-214,-744\nc-10,12,-21,25,-33,39s-32,39,-32,39c-6,-5.3,-15,-14,-27,-26s25,-30,25,-30\nc26.7,-32.7,52,-63,76,-91s52,-60,52,-60s208,722,208,722\nc56,-175.3,126.3,-397.3,211,-666c84.7,-268.7,153.8,-488.2,207.5,-658.5\nc53.7,-170.3,84.5,-266.8,92.5,-289.5z\nM" + (1001 + extraVinculum) + " " + hLinePad2 + "h400000v" + (40 + extraVinculum) + "h-400000z";
    };
    sqrtSize3 = function sqrtSize32(extraVinculum, hLinePad2) {
      return "M424," + (2398 + extraVinculum + hLinePad2) + "\nc-1.3,-0.7,-38.5,-172,-111.5,-514c-73,-342,-109.8,-513.3,-110.5,-514\nc0,-2,-10.7,14.3,-32,49c-4.7,7.3,-9.8,15.7,-15.5,25c-5.7,9.3,-9.8,16,-12.5,20\ns-5,7,-5,7c-4,-3.3,-8.3,-7.7,-13,-13s-13,-13,-13,-13s76,-122,76,-122s77,-121,77,-121\ns209,968,209,968c0,-2,84.7,-361.7,254,-1079c169.3,-717.3,254.7,-1077.7,256,-1081\nl" + extraVinculum / 4.223 + " -" + extraVinculum + "c4,-6.7,10,-10,18,-10 H400000\nv" + (40 + extraVinculum) + "H1014.6\ns-87.3,378.7,-272.6,1166c-185.3,787.3,-279.3,1182.3,-282,1185\nc-2,6,-10,9,-24,9\nc-8,0,-12,-0.7,-12,-2z M" + (1001 + extraVinculum) + " " + hLinePad2 + "\nh400000v" + (40 + extraVinculum) + "h-400000z";
    };
    sqrtSize4 = function sqrtSize42(extraVinculum, hLinePad2) {
      return "M473," + (2713 + extraVinculum + hLinePad2) + "\nc339.3,-1799.3,509.3,-2700,510,-2702 l" + extraVinculum / 5.298 + " -" + extraVinculum + "\nc3.3,-7.3,9.3,-11,18,-11 H400000v" + (40 + extraVinculum) + "H1017.7\ns-90.5,478,-276.2,1466c-185.7,988,-279.5,1483,-281.5,1485c-2,6,-10,9,-24,9\nc-8,0,-12,-0.7,-12,-2c0,-1.3,-5.3,-32,-16,-92c-50.7,-293.3,-119.7,-693.3,-207,-1200\nc0,-1.3,-5.3,8.7,-16,30c-10.7,21.3,-21.3,42.7,-32,64s-16,33,-16,33s-26,-26,-26,-26\ns76,-153,76,-153s77,-151,77,-151c0.7,0.7,35.7,202,105,604c67.3,400.7,102,602.7,104,\n606zM" + (1001 + extraVinculum) + " " + hLinePad2 + "h400000v" + (40 + extraVinculum) + "H1017.7z";
    };
    phasePath = function phasePath2(y2) {
      var x2 = y2 / 2;
      return "M400000 " + y2 + " H0 L" + x2 + " 0 l65 45 L145 " + (y2 - 80) + " H400000z";
    };
    sqrtTall = function sqrtTall2(extraVinculum, hLinePad2, viewBoxHeight) {
      var vertSegment = viewBoxHeight - 54 - hLinePad2 - extraVinculum;
      return "M702 " + (extraVinculum + hLinePad2) + "H400000" + (40 + extraVinculum) + "\nH742v" + vertSegment + "l-4 4-4 4c-.667.7 -2 1.5-4 2.5s-4.167 1.833-6.5 2.5-5.5 1-9.5 1\nh-12l-28-84c-16.667-52-96.667 -294.333-240-727l-212 -643 -85 170\nc-4-3.333-8.333-7.667-13 -13l-13-13l77-155 77-156c66 199.333 139 419.667\n219 661 l218 661zM702 " + hLinePad2 + "H400000v" + (40 + extraVinculum) + "H742z";
    };
    sqrtPath = function sqrtPath2(size, extraVinculum, viewBoxHeight) {
      extraVinculum = 1e3 * extraVinculum;
      var path2 = "";
      switch (size) {
        case "sqrtMain":
          path2 = sqrtMain(extraVinculum, hLinePad);
          break;
        case "sqrtSize1":
          path2 = sqrtSize1(extraVinculum, hLinePad);
          break;
        case "sqrtSize2":
          path2 = sqrtSize2(extraVinculum, hLinePad);
          break;
        case "sqrtSize3":
          path2 = sqrtSize3(extraVinculum, hLinePad);
          break;
        case "sqrtSize4":
          path2 = sqrtSize4(extraVinculum, hLinePad);
          break;
        case "sqrtTall":
          path2 = sqrtTall(extraVinculum, hLinePad, viewBoxHeight);
      }
      return path2;
    };
    innerPath = function innerPath2(name, height) {
      switch (name) {
        case "\u239C":
          return doubleBrushStroke("M291 0 H417 V" + height + " H291z");
        case "\u2223":
          return doubleBrushStroke("M145 0 H188 V" + height + " H145z");
        case "\u2225":
          return doubleBrushStroke("M145 0 H188 V" + height + " H145z") + doubleBrushStroke("M367 0 H410 V" + height + " H367z");
        case "\u239F":
          return doubleBrushStroke("M457 0 H583 V" + height + " H457z");
        case "\u23A2":
          return doubleBrushStroke("M319 0 H403 V" + height + " H319z");
        case "\u23A5":
          return doubleBrushStroke("M263 0 H347 V" + height + " H263z");
        case "\u23AA":
          return doubleBrushStroke("M384 0 H504 V" + height + " H384z");
        case "\u23D0":
          return doubleBrushStroke("M312 0 H355 V" + height + " H312z");
        case "\u2016":
          return doubleBrushStroke("M257 0 H300 V" + height + " H257z") + doubleBrushStroke("M478 0 H521 V" + height + " H478z");
        default:
          return "";
      }
    };
    path = {
      // The doubleleftarrow geometry is from glyph U+21D0 in the font KaTeX Main
      doubleleftarrow: "M262 157\nl10-10c34-36 62.7-77 86-123 3.3-8 5-13.3 5-16 0-5.3-6.7-8-20-8-7.3\n 0-12.2.5-14.5 1.5-2.3 1-4.8 4.5-7.5 10.5-49.3 97.3-121.7 169.3-217 216-28\n 14-57.3 25-88 33-6.7 2-11 3.8-13 5.5-2 1.7-3 4.2-3 7.5s1 5.8 3 7.5\nc2 1.7 6.3 3.5 13 5.5 68 17.3 128.2 47.8 180.5 91.5 52.3 43.7 93.8 96.2 124.5\n 157.5 9.3 8 15.3 12.3 18 13h6c12-.7 18-4 18-10 0-2-1.7-7-5-15-23.3-46-52-87\n-86-123l-10-10h399738v-40H218c328 0 0 0 0 0l-10-8c-26.7-20-65.7-43-117-69 2.7\n-2 6-3.7 10-5 36.7-16 72.3-37.3 107-64l10-8h399782v-40z\nm8 0v40h399730v-40zm0 194v40h399730v-40z",
      // doublerightarrow is from glyph U+21D2 in font KaTeX Main
      doublerightarrow: "M399738 392l\n-10 10c-34 36-62.7 77-86 123-3.3 8-5 13.3-5 16 0 5.3 6.7 8 20 8 7.3 0 12.2-.5\n 14.5-1.5 2.3-1 4.8-4.5 7.5-10.5 49.3-97.3 121.7-169.3 217-216 28-14 57.3-25 88\n-33 6.7-2 11-3.8 13-5.5 2-1.7 3-4.2 3-7.5s-1-5.8-3-7.5c-2-1.7-6.3-3.5-13-5.5-68\n-17.3-128.2-47.8-180.5-91.5-52.3-43.7-93.8-96.2-124.5-157.5-9.3-8-15.3-12.3-18\n-13h-6c-12 .7-18 4-18 10 0 2 1.7 7 5 15 23.3 46 52 87 86 123l10 10H0v40h399782\nc-328 0 0 0 0 0l10 8c26.7 20 65.7 43 117 69-2.7 2-6 3.7-10 5-36.7 16-72.3 37.3\n-107 64l-10 8H0v40zM0 157v40h399730v-40zm0 194v40h399730v-40z",
      // leftarrow is from glyph U+2190 in font KaTeX Main
      leftarrow: "M400000 241H110l3-3c68.7-52.7 113.7-120\n 135-202 4-14.7 6-23 6-25 0-7.3-7-11-21-11-8 0-13.2.8-15.5 2.5-2.3 1.7-4.2 5.8\n-5.5 12.5-1.3 4.7-2.7 10.3-4 17-12 48.7-34.8 92-68.5 130S65.3 228.3 18 247\nc-10 4-16 7.7-18 11 0 8.7 6 14.3 18 17 47.3 18.7 87.8 47 121.5 85S196 441.3 208\n 490c.7 2 1.3 5 2 9s1.2 6.7 1.5 8c.3 1.3 1 3.3 2 6s2.2 4.5 3.5 5.5c1.3 1 3.3\n 1.8 6 2.5s6 1 10 1c14 0 21-3.7 21-11 0-2-2-10.3-6-25-20-79.3-65-146.7-135-202\n l-3-3h399890zM100 241v40h399900v-40z",
      // overbrace is from glyphs U+23A9/23A8/23A7 in font KaTeX_Size4-Regular
      leftbrace: "M6 548l-6-6v-35l6-11c56-104 135.3-181.3 238-232 57.3-28.7 117\n-45 179-50h399577v120H403c-43.3 7-81 15-113 26-100.7 33-179.7 91-237 174-2.7\n 5-6 9-10 13-.7 1-7.3 1-20 1H6z",
      leftbraceunder: "M0 6l6-6h17c12.688 0 19.313.3 20 1 4 4 7.313 8.3 10 13\n 35.313 51.3 80.813 93.8 136.5 127.5 55.688 33.7 117.188 55.8 184.5 66.5.688\n 0 2 .3 4 1 18.688 2.7 76 4.3 172 5h399450v120H429l-6-1c-124.688-8-235-61.7\n-331-161C60.687 138.7 32.312 99.3 7 54L0 41V6z",
      // overgroup is from the MnSymbol package (public domain)
      leftgroup: "M400000 80\nH435C64 80 168.3 229.4 21 260c-5.9 1.2-18 0-18 0-2 0-3-1-3-3v-38C76 61 257 0\n 435 0h399565z",
      leftgroupunder: "M400000 262\nH435C64 262 168.3 112.6 21 82c-5.9-1.2-18 0-18 0-2 0-3 1-3 3v38c76 158 257 219\n 435 219h399565z",
      // Harpoons are from glyph U+21BD in font KaTeX Main
      leftharpoon: "M0 267c.7 5.3 3 10 7 14h399993v-40H93c3.3\n-3.3 10.2-9.5 20.5-18.5s17.8-15.8 22.5-20.5c50.7-52 88-110.3 112-175 4-11.3 5\n-18.3 3-21-1.3-4-7.3-6-18-6-8 0-13 .7-15 2s-4.7 6.7-8 16c-42 98.7-107.3 174.7\n-196 228-6.7 4.7-10.7 8-12 10-1.3 2-2 5.7-2 11zm100-26v40h399900v-40z",
      leftharpoonplus: "M0 267c.7 5.3 3 10 7 14h399993v-40H93c3.3-3.3 10.2-9.5\n 20.5-18.5s17.8-15.8 22.5-20.5c50.7-52 88-110.3 112-175 4-11.3 5-18.3 3-21-1.3\n-4-7.3-6-18-6-8 0-13 .7-15 2s-4.7 6.7-8 16c-42 98.7-107.3 174.7-196 228-6.7 4.7\n-10.7 8-12 10-1.3 2-2 5.7-2 11zm100-26v40h399900v-40zM0 435v40h400000v-40z\nm0 0v40h400000v-40z",
      leftharpoondown: "M7 241c-4 4-6.333 8.667-7 14 0 5.333.667 9 2 11s5.333\n 5.333 12 10c90.667 54 156 130 196 228 3.333 10.667 6.333 16.333 9 17 2 .667 5\n 1 9 1h5c10.667 0 16.667-2 18-6 2-2.667 1-9.667-3-21-32-87.333-82.667-157.667\n-152-211l-3-3h399907v-40zM93 281 H400000 v-40L7 241z",
      leftharpoondownplus: "M7 435c-4 4-6.3 8.7-7 14 0 5.3.7 9 2 11s5.3 5.3 12\n 10c90.7 54 156 130 196 228 3.3 10.7 6.3 16.3 9 17 2 .7 5 1 9 1h5c10.7 0 16.7\n-2 18-6 2-2.7 1-9.7-3-21-32-87.3-82.7-157.7-152-211l-3-3h399907v-40H7zm93 0\nv40h399900v-40zM0 241v40h399900v-40zm0 0v40h399900v-40z",
      // hook is from glyph U+21A9 in font KaTeX Main
      lefthook: "M400000 281 H103s-33-11.2-61-33.5S0 197.3 0 164s14.2-61.2 42.5\n-83.5C70.8 58.2 104 47 142 47 c16.7 0 25 6.7 25 20 0 12-8.7 18.7-26 20-40 3.3\n-68.7 15.7-86 37-10 12-15 25.3-15 40 0 22.7 9.8 40.7 29.5 54 19.7 13.3 43.5 21\n 71.5 23h399859zM103 281v-40h399897v40z",
      leftlinesegment: doubleBrushStroke("M40 281 V428 H0 V94 H40 V241 H400000 v40z"),
      leftbracketunder: doubleBrushStroke("M0 0 h120 V290 H399995 v120 H0z"),
      leftbracketover: doubleBrushStroke("M0 440 h120 V150 H399995 v-120 H0z"),
      leftmapsto: doubleBrushStroke("M40 281 V448H0V74H40V241H400000v40z"),
      // tofrom is from glyph U+21C4 in font KaTeX AMS Regular
      leftToFrom: "M0 147h400000v40H0zm0 214c68 40 115.7 95.7 143 167h22c15.3 0 23\n-.3 23-1 0-1.3-5.3-13.7-16-37-18-35.3-41.3-69-70-101l-7-8h399905v-40H95l7-8\nc28.7-32 52-65.7 70-101 10.7-23.3 16-35.7 16-37 0-.7-7.7-1-23-1h-22C115.7 265.3\n 68 321 0 361zm0-174v-40h399900v40zm100 154v40h399900v-40z",
      longequal: doubleBrushStroke("M0 50 h400000 v40H0z m0 194h40000v40H0z"),
      midbrace: "M200428 334\nc-100.7-8.3-195.3-44-280-108-55.3-42-101.7-93-139-153l-9-14c-2.7 4-5.7 8.7-9 14\n-53.3 86.7-123.7 153-211 199-66.7 36-137.3 56.3-212 62H0V214h199568c178.3-11.7\n 311.7-78.3 403-201 6-8 9.7-12 11-12 .7-.7 6.7-1 18-1s17.3.3 18 1c1.3 0 5 4 11\n 12 44.7 59.3 101.3 106.3 170 141s145.3 54.3 229 60h199572v120z",
      midbraceunder: "M199572 214\nc100.7 8.3 195.3 44 280 108 55.3 42 101.7 93 139 153l9 14c2.7-4 5.7-8.7 9-14\n 53.3-86.7 123.7-153 211-199 66.7-36 137.3-56.3 212-62h199568v120H200432c-178.3\n 11.7-311.7 78.3-403 201-6 8-9.7 12-11 12-.7.7-6.7 1-18 1s-17.3-.3-18-1c-1.3 0\n-5-4-11-12-44.7-59.3-101.3-106.3-170-141s-145.3-54.3-229-60H0V214z",
      oiintSize1: "M512.6 71.6c272.6 0 320.3 106.8 320.3 178.2 0 70.8-47.7 177.6\n-320.3 177.6S193.1 320.6 193.1 249.8c0-71.4 46.9-178.2 319.5-178.2z\nm368.1 178.2c0-86.4-60.9-215.4-368.1-215.4-306.4 0-367.3 129-367.3 215.4 0 85.8\n60.9 214.8 367.3 214.8 307.2 0 368.1-129 368.1-214.8z",
      oiintSize2: "M757.8 100.1c384.7 0 451.1 137.6 451.1 230 0 91.3-66.4 228.8\n-451.1 228.8-386.3 0-452.7-137.5-452.7-228.8 0-92.4 66.4-230 452.7-230z\nm502.4 230c0-111.2-82.4-277.2-502.4-277.2s-504 166-504 277.2\nc0 110 84 276 504 276s502.4-166 502.4-276z",
      oiiintSize1: "M681.4 71.6c408.9 0 480.5 106.8 480.5 178.2 0 70.8-71.6 177.6\n-480.5 177.6S202.1 320.6 202.1 249.8c0-71.4 70.5-178.2 479.3-178.2z\nm525.8 178.2c0-86.4-86.8-215.4-525.7-215.4-437.9 0-524.7 129-524.7 215.4 0\n85.8 86.8 214.8 524.7 214.8 438.9 0 525.7-129 525.7-214.8z",
      oiiintSize2: "M1021.2 53c603.6 0 707.8 165.8 707.8 277.2 0 110-104.2 275.8\n-707.8 275.8-606 0-710.2-165.8-710.2-275.8C311 218.8 415.2 53 1021.2 53z\nm770.4 277.1c0-131.2-126.4-327.6-770.5-327.6S248.4 198.9 248.4 330.1\nc0 130 128.8 326.4 772.7 326.4s770.5-196.4 770.5-326.4z",
      rightarrow: "M0 241v40h399891c-47.3 35.3-84 78-110 128\n-16.7 32-27.7 63.7-33 95 0 1.3-.2 2.7-.5 4-.3 1.3-.5 2.3-.5 3 0 7.3 6.7 11 20\n 11 8 0 13.2-.8 15.5-2.5 2.3-1.7 4.2-5.5 5.5-11.5 2-13.3 5.7-27 11-41 14.7-44.7\n 39-84.5 73-119.5s73.7-60.2 119-75.5c6-2 9-5.7 9-11s-3-9-9-11c-45.3-15.3-85\n-40.5-119-75.5s-58.3-74.8-73-119.5c-4.7-14-8.3-27.3-11-40-1.3-6.7-3.2-10.8-5.5\n-12.5-2.3-1.7-7.5-2.5-15.5-2.5-14 0-21 3.7-21 11 0 2 2 10.3 6 25 20.7 83.3 67\n 151.7 139 205zm0 0v40h399900v-40z",
      rightbrace: "M400000 542l\n-6 6h-17c-12.7 0-19.3-.3-20-1-4-4-7.3-8.3-10-13-35.3-51.3-80.8-93.8-136.5-127.5\ns-117.2-55.8-184.5-66.5c-.7 0-2-.3-4-1-18.7-2.7-76-4.3-172-5H0V214h399571l6 1\nc124.7 8 235 61.7 331 161 31.3 33.3 59.7 72.7 85 118l7 13v35z",
      rightbraceunder: "M399994 0l6 6v35l-6 11c-56 104-135.3 181.3-238 232-57.3\n 28.7-117 45-179 50H-300V214h399897c43.3-7 81-15 113-26 100.7-33 179.7-91 237\n-174 2.7-5 6-9 10-13 .7-1 7.3-1 20-1h17z",
      rightgroup: "M0 80h399565c371 0 266.7 149.4 414 180 5.9 1.2 18 0 18 0 2 0\n 3-1 3-3v-38c-76-158-257-219-435-219H0z",
      rightgroupunder: "M0 262h399565c371 0 266.7-149.4 414-180 5.9-1.2 18 0 18\n 0 2 0 3 1 3 3v38c-76 158-257 219-435 219H0z",
      rightharpoon: "M0 241v40h399993c4.7-4.7 7-9.3 7-14 0-9.3\n-3.7-15.3-11-18-92.7-56.7-159-133.7-199-231-3.3-9.3-6-14.7-8-16-2-1.3-7-2-15-2\n-10.7 0-16.7 2-18 6-2 2.7-1 9.7 3 21 15.3 42 36.7 81.8 64 119.5 27.3 37.7 58\n 69.2 92 94.5zm0 0v40h399900v-40z",
      rightharpoonplus: "M0 241v40h399993c4.7-4.7 7-9.3 7-14 0-9.3-3.7-15.3-11\n-18-92.7-56.7-159-133.7-199-231-3.3-9.3-6-14.7-8-16-2-1.3-7-2-15-2-10.7 0-16.7\n 2-18 6-2 2.7-1 9.7 3 21 15.3 42 36.7 81.8 64 119.5 27.3 37.7 58 69.2 92 94.5z\nm0 0v40h399900v-40z m100 194v40h399900v-40zm0 0v40h399900v-40z",
      rightharpoondown: "M399747 511c0 7.3 6.7 11 20 11 8 0 13-.8 15-2.5s4.7-6.8\n 8-15.5c40-94 99.3-166.3 178-217 13.3-8 20.3-12.3 21-13 5.3-3.3 8.5-5.8 9.5\n-7.5 1-1.7 1.5-5.2 1.5-10.5s-2.3-10.3-7-15H0v40h399908c-34 25.3-64.7 57-92 95\n-27.3 38-48.7 77.7-64 119-3.3 8.7-5 14-5 16zM0 241v40h399900v-40z",
      rightharpoondownplus: "M399747 705c0 7.3 6.7 11 20 11 8 0 13-.8\n 15-2.5s4.7-6.8 8-15.5c40-94 99.3-166.3 178-217 13.3-8 20.3-12.3 21-13 5.3-3.3\n 8.5-5.8 9.5-7.5 1-1.7 1.5-5.2 1.5-10.5s-2.3-10.3-7-15H0v40h399908c-34 25.3\n-64.7 57-92 95-27.3 38-48.7 77.7-64 119-3.3 8.7-5 14-5 16zM0 435v40h399900v-40z\nm0-194v40h400000v-40zm0 0v40h400000v-40z",
      righthook: "M399859 241c-764 0 0 0 0 0 40-3.3 68.7-15.7 86-37 10-12 15-25.3\n 15-40 0-22.7-9.8-40.7-29.5-54-19.7-13.3-43.5-21-71.5-23-17.3-1.3-26-8-26-20 0\n-13.3 8.7-20 26-20 38 0 71 11.2 99 33.5 0 0 7 5.6 21 16.7 14 11.2 21 33.5 21\n 66.8s-14 61.2-42 83.5c-28 22.3-61 33.5-99 33.5L0 241z M0 281v-40h399859v40z",
      rightlinesegment: doubleBrushStroke("M399960 241 V94 h40 V428 h-40 V281 H0 v-40z"),
      rightbracketunder: doubleBrushStroke("M399995 0 h-120 V290 H0 v120 H400000z"),
      rightbracketover: doubleBrushStroke("M399995 440 h-120 V150 H0 v-120 H399995z"),
      rightToFrom: "M400000 167c-70.7-42-118-97.7-142-167h-23c-15.3 0-23 .3-23\n 1 0 1.3 5.3 13.7 16 37 18 35.3 41.3 69 70 101l7 8H0v40h399905l-7 8c-28.7 32\n-52 65.7-70 101-10.7 23.3-16 35.7-16 37 0 .7 7.7 1 23 1h23c24-69.3 71.3-125 142\n-167z M100 147v40h399900v-40zM0 341v40h399900v-40z",
      // twoheadleftarrow is from glyph U+219E in font KaTeX AMS Regular
      twoheadleftarrow: "M0 167c68 40\n 115.7 95.7 143 167h22c15.3 0 23-.3 23-1 0-1.3-5.3-13.7-16-37-18-35.3-41.3-69\n-70-101l-7-8h125l9 7c50.7 39.3 85 86 103 140h46c0-4.7-6.3-18.7-19-42-18-35.3\n-40-67.3-66-96l-9-9h399716v-40H284l9-9c26-28.7 48-60.7 66-96 12.7-23.333 19\n-37.333 19-42h-46c-18 54-52.3 100.7-103 140l-9 7H95l7-8c28.7-32 52-65.7 70-101\n 10.7-23.333 16-35.7 16-37 0-.7-7.7-1-23-1h-22C115.7 71.3 68 127 0 167z",
      twoheadrightarrow: "M400000 167\nc-68-40-115.7-95.7-143-167h-22c-15.3 0-23 .3-23 1 0 1.3 5.3 13.7 16 37 18 35.3\n 41.3 69 70 101l7 8h-125l-9-7c-50.7-39.3-85-86-103-140h-46c0 4.7 6.3 18.7 19 42\n 18 35.3 40 67.3 66 96l9 9H0v40h399716l-9 9c-26 28.7-48 60.7-66 96-12.7 23.333\n-19 37.333-19 42h46c18-54 52.3-100.7 103-140l9-7h125l-7 8c-28.7 32-52 65.7-70\n 101-10.7 23.333-16 35.7-16 37 0 .7 7.7 1 23 1h22c27.3-71.3 75-127 143-167z",
      // tilde1 is a modified version of a glyph from the MnSymbol package
      tilde1: "M200 55.538c-77 0-168 73.953-177 73.953-3 0-7\n-2.175-9-5.437L2 97c-1-2-2-4-2-6 0-4 2-7 5-9l20-12C116 12 171 0 207 0c86 0\n 114 68 191 68 78 0 168-68 177-68 4 0 7 2 9 5l12 19c1 2.175 2 4.35 2 6.525 0\n 4.35-2 7.613-5 9.788l-19 13.05c-92 63.077-116.937 75.308-183 76.128\n-68.267.847-113-73.952-191-73.952z",
      // ditto tilde2, tilde3, & tilde4
      tilde2: "M344 55.266c-142 0-300.638 81.316-311.5 86.418\n-8.01 3.762-22.5 10.91-23.5 5.562L1 120c-1-2-1-3-1-4 0-5 3-9 8-10l18.4-9C160.9\n 31.9 283 0 358 0c148 0 188 122 331 122s314-97 326-97c4 0 8 2 10 7l7 21.114\nc1 2.14 1 3.21 1 4.28 0 5.347-3 9.626-7 10.696l-22.3 12.622C852.6 158.372 751\n 181.476 676 181.476c-149 0-189-126.21-332-126.21z",
      tilde3: "M786 59C457 59 32 175.242 13 175.242c-6 0-10-3.457\n-11-10.37L.15 138c-1-7 3-12 10-13l19.2-6.4C378.4 40.7 634.3 0 804.3 0c337 0\n 411.8 157 746.8 157 328 0 754-112 773-112 5 0 10 3 11 9l1 14.075c1 8.066-.697\n 16.595-6.697 17.492l-21.052 7.31c-367.9 98.146-609.15 122.696-778.15 122.696\n -338 0-409-156.573-744-156.573z",
      tilde4: "M786 58C457 58 32 177.487 13 177.487c-6 0-10-3.345\n-11-10.035L.15 143c-1-7 3-12 10-13l22-6.7C381.2 35 637.15 0 807.15 0c337 0 409\n 177 744 177 328 0 754-127 773-127 5 0 10 3 11 9l1 14.794c1 7.805-3 13.38-9\n 14.495l-20.7 5.574c-366.85 99.79-607.3 139.372-776.3 139.372-338 0-409\n -175.236-744-175.236z",
      // vec is from glyph U+20D7 in font KaTeX Main
      vec: "M377 20c0-5.333 1.833-10 5.5-14S391 0 397 0c4.667 0 8.667 1.667 12 5\n3.333 2.667 6.667 9 10 19 6.667 24.667 20.333 43.667 41 57 7.333 4.667 11\n10.667 11 18 0 6-1 10-3 12s-6.667 5-14 9c-28.667 14.667-53.667 35.667-75 63\n-1.333 1.333-3.167 3.5-5.5 6.5s-4 4.833-5 5.5c-1 .667-2.5 1.333-4.5 2s-4.333 1\n-7 1c-4.667 0-9.167-1.833-13.5-5.5S337 184 337 178c0-12.667 15.667-32.333 47-59\nH213l-171-1c-8.667-6-13-12.333-13-19 0-4.667 4.333-11.333 13-20h359\nc-16-25.333-24-45-24-59z",
      // widehat1 is a modified version of a glyph from the MnSymbol package
      widehat1: "M529 0h5l519 115c5 1 9 5 9 10 0 1-1 2-1 3l-4 22\nc-1 5-5 9-11 9h-2L532 67 19 159h-2c-5 0-9-4-11-9l-5-22c-1-6 2-12 8-13z",
      // ditto widehat2, widehat3, & widehat4
      widehat2: "M1181 0h2l1171 176c6 0 10 5 10 11l-2 23c-1 6-5 10\n-11 10h-1L1182 67 15 220h-1c-6 0-10-4-11-10l-2-23c-1-6 4-11 10-11z",
      widehat3: "M1181 0h2l1171 236c6 0 10 5 10 11l-2 23c-1 6-5 10\n-11 10h-1L1182 67 15 280h-1c-6 0-10-4-11-10l-2-23c-1-6 4-11 10-11z",
      widehat4: "M1181 0h2l1171 296c6 0 10 5 10 11l-2 23c-1 6-5 10\n-11 10h-1L1182 67 15 340h-1c-6 0-10-4-11-10l-2-23c-1-6 4-11 10-11z",
      // widecheck paths are all inverted versions of widehat
      widecheck1: "M529,159h5l519,-115c5,-1,9,-5,9,-10c0,-1,-1,-2,-1,-3l-4,-22c-1,\n-5,-5,-9,-11,-9h-2l-512,92l-513,-92h-2c-5,0,-9,4,-11,9l-5,22c-1,6,2,12,8,13z",
      widecheck2: "M1181,220h2l1171,-176c6,0,10,-5,10,-11l-2,-23c-1,-6,-5,-10,\n-11,-10h-1l-1168,153l-1167,-153h-1c-6,0,-10,4,-11,10l-2,23c-1,6,4,11,10,11z",
      widecheck3: "M1181,280h2l1171,-236c6,0,10,-5,10,-11l-2,-23c-1,-6,-5,-10,\n-11,-10h-1l-1168,213l-1167,-213h-1c-6,0,-10,4,-11,10l-2,23c-1,6,4,11,10,11z",
      widecheck4: "M1181,340h2l1171,-296c6,0,10,-5,10,-11l-2,-23c-1,-6,-5,-10,\n-11,-10h-1l-1168,273l-1167,-273h-1c-6,0,-10,4,-11,10l-2,23c-1,6,4,11,10,11z",
      // The next ten paths support reaction arrows from the mhchem package.
      // Arrows for \ce{<-->} are offset from xAxis by 0.22ex, per mhchem in LaTeX
      // baraboveleftarrow is mostly from glyph U+2190 in font KaTeX Main
      baraboveleftarrow: "M400000 620h-399890l3 -3c68.7 -52.7 113.7 -120 135 -202\nc4 -14.7 6 -23 6 -25c0 -7.3 -7 -11 -21 -11c-8 0 -13.2 0.8 -15.5 2.5\nc-2.3 1.7 -4.2 5.8 -5.5 12.5c-1.3 4.7 -2.7 10.3 -4 17c-12 48.7 -34.8 92 -68.5 130\ns-74.2 66.3 -121.5 85c-10 4 -16 7.7 -18 11c0 8.7 6 14.3 18 17c47.3 18.7 87.8 47\n121.5 85s56.5 81.3 68.5 130c0.7 2 1.3 5 2 9s1.2 6.7 1.5 8c0.3 1.3 1 3.3 2 6\ns2.2 4.5 3.5 5.5c1.3 1 3.3 1.8 6 2.5s6 1 10 1c14 0 21 -3.7 21 -11\nc0 -2 -2 -10.3 -6 -25c-20 -79.3 -65 -146.7 -135 -202l-3 -3h399890z\nM100 620v40h399900v-40z M0 241v40h399900v-40zM0 241v40h399900v-40z",
      // rightarrowabovebar is mostly from glyph U+2192, KaTeX Main
      rightarrowabovebar: "M0 241v40h399891c-47.3 35.3-84 78-110 128-16.7 32\n-27.7 63.7-33 95 0 1.3-.2 2.7-.5 4-.3 1.3-.5 2.3-.5 3 0 7.3 6.7 11 20 11 8 0\n13.2-.8 15.5-2.5 2.3-1.7 4.2-5.5 5.5-11.5 2-13.3 5.7-27 11-41 14.7-44.7 39\n-84.5 73-119.5s73.7-60.2 119-75.5c6-2 9-5.7 9-11s-3-9-9-11c-45.3-15.3-85-40.5\n-119-75.5s-58.3-74.8-73-119.5c-4.7-14-8.3-27.3-11-40-1.3-6.7-3.2-10.8-5.5\n-12.5-2.3-1.7-7.5-2.5-15.5-2.5-14 0-21 3.7-21 11 0 2 2 10.3 6 25 20.7 83.3 67\n151.7 139 205zm96 379h399894v40H0zm0 0h399904v40H0z",
      // The short left harpoon has 0.5em (i.e. 500 units) kern on the left end.
      // Ref from mhchem.sty: \rlap{\raisebox{-.22ex}{$\kern0.5em
      baraboveshortleftharpoon: "M507,435c-4,4,-6.3,8.7,-7,14c0,5.3,0.7,9,2,11\nc1.3,2,5.3,5.3,12,10c90.7,54,156,130,196,228c3.3,10.7,6.3,16.3,9,17\nc2,0.7,5,1,9,1c0,0,5,0,5,0c10.7,0,16.7,-2,18,-6c2,-2.7,1,-9.7,-3,-21\nc-32,-87.3,-82.7,-157.7,-152,-211c0,0,-3,-3,-3,-3l399351,0l0,-40\nc-398570,0,-399437,0,-399437,0z M593 435 v40 H399500 v-40z\nM0 281 v-40 H399908 v40z M0 281 v-40 H399908 v40z",
      rightharpoonaboveshortbar: "M0,241 l0,40c399126,0,399993,0,399993,0\nc4.7,-4.7,7,-9.3,7,-14c0,-9.3,-3.7,-15.3,-11,-18c-92.7,-56.7,-159,-133.7,-199,\n-231c-3.3,-9.3,-6,-14.7,-8,-16c-2,-1.3,-7,-2,-15,-2c-10.7,0,-16.7,2,-18,6\nc-2,2.7,-1,9.7,3,21c15.3,42,36.7,81.8,64,119.5c27.3,37.7,58,69.2,92,94.5z\nM0 241 v40 H399908 v-40z M0 475 v-40 H399500 v40z M0 475 v-40 H399500 v40z",
      shortbaraboveleftharpoon: "M7,435c-4,4,-6.3,8.7,-7,14c0,5.3,0.7,9,2,11\nc1.3,2,5.3,5.3,12,10c90.7,54,156,130,196,228c3.3,10.7,6.3,16.3,9,17c2,0.7,5,1,9,\n1c0,0,5,0,5,0c10.7,0,16.7,-2,18,-6c2,-2.7,1,-9.7,-3,-21c-32,-87.3,-82.7,-157.7,\n-152,-211c0,0,-3,-3,-3,-3l399907,0l0,-40c-399126,0,-399993,0,-399993,0z\nM93 435 v40 H400000 v-40z M500 241 v40 H400000 v-40z M500 241 v40 H400000 v-40z",
      shortrightharpoonabovebar: "M53,241l0,40c398570,0,399437,0,399437,0\nc4.7,-4.7,7,-9.3,7,-14c0,-9.3,-3.7,-15.3,-11,-18c-92.7,-56.7,-159,-133.7,-199,\n-231c-3.3,-9.3,-6,-14.7,-8,-16c-2,-1.3,-7,-2,-15,-2c-10.7,0,-16.7,2,-18,6\nc-2,2.7,-1,9.7,3,21c15.3,42,36.7,81.8,64,119.5c27.3,37.7,58,69.2,92,94.5z\nM500 241 v40 H399408 v-40z M500 435 v40 H400000 v-40z"
    };
    tallDelim = function tallDelim2(label, midHeight) {
      switch (label) {
        case "lbrack":
          return "M403 1759 V84 H666 V0 H319 V1759 v" + midHeight + " v1759 v84 h347 v-84\nH403z M403 1759 V0 H319 V1759 v" + midHeight + " v1759 v84 h84z";
        case "rbrack":
          return "M347 1759 V0 H0 V84 H263 V1759 v" + midHeight + " v1759 H0 v84 H347z\nM347 1759 V0 H263 V1759 v" + midHeight + " v1759 h84z";
        case "vert":
          return "M145 15 v585 v" + midHeight + " v585 c2.667,10,9.667,15,21,15\nc10,0,16.667,-5,20,-15 v-585 v" + -midHeight + " v-585 c-2.667,-10,-9.667,-15,-21,-15\nc-10,0,-16.667,5,-20,15z M188 15 H145 v585 v" + midHeight + " v585 h43z";
        case "doublevert":
          return "M145 15 v585 v" + midHeight + " v585 c2.667,10,9.667,15,21,15\nc10,0,16.667,-5,20,-15 v-585 v" + -midHeight + " v-585 c-2.667,-10,-9.667,-15,-21,-15\nc-10,0,-16.667,5,-20,15z M188 15 H145 v585 v" + midHeight + " v585 h43z\nM367 15 v585 v" + midHeight + " v585 c2.667,10,9.667,15,21,15\nc10,0,16.667,-5,20,-15 v-585 v" + -midHeight + " v-585 c-2.667,-10,-9.667,-15,-21,-15\nc-10,0,-16.667,5,-20,15z M410 15 H367 v585 v" + midHeight + " v585 h43z";
        case "lfloor":
          return "M319 602 V0 H403 V602 v" + midHeight + " v1715 h263 v84 H319z\nMM319 602 V0 H403 V602 v" + midHeight + " v1715 H319z";
        case "rfloor":
          return "M319 602 V0 H403 V602 v" + midHeight + " v1799 H0 v-84 H319z\nMM319 602 V0 H403 V602 v" + midHeight + " v1715 H319z";
        case "lceil":
          return "M403 1759 V84 H666 V0 H319 V1759 v" + midHeight + " v602 h84z\nM403 1759 V0 H319 V1759 v" + midHeight + " v602 h84z";
        case "rceil":
          return "M347 1759 V0 H0 V84 H263 V1759 v" + midHeight + " v602 h84z\nM347 1759 V0 h-84 V1759 v" + midHeight + " v602 h84z";
        case "lparen":
          return "M863,9c0,-2,-2,-5,-6,-9c0,0,-17,0,-17,0c-12.7,0,-19.3,0.3,-20,1\nc-5.3,5.3,-10.3,11,-15,17c-242.7,294.7,-395.3,682,-458,1162c-21.3,163.3,-33.3,349,\n-36,557 l0," + (midHeight + 84) + "c0.2,6,0,26,0,60c2,159.3,10,310.7,24,454c53.3,528,210,\n949.7,470,1265c4.7,6,9.7,11.7,15,17c0.7,0.7,7,1,19,1c0,0,18,0,18,0c4,-4,6,-7,6,-9\nc0,-2.7,-3.3,-8.7,-10,-18c-135.3,-192.7,-235.5,-414.3,-300.5,-665c-65,-250.7,-102.5,\n-544.7,-112.5,-882c-2,-104,-3,-167,-3,-189\nl0,-" + (midHeight + 92) + "c0,-162.7,5.7,-314,17,-454c20.7,-272,63.7,-513,129,-723c65.3,\n-210,155.3,-396.3,270,-559c6.7,-9.3,10,-15.3,10,-18z";
        case "rparen":
          return "M76,0c-16.7,0,-25,3,-25,9c0,2,2,6.3,6,13c21.3,28.7,42.3,60.3,\n63,95c96.7,156.7,172.8,332.5,228.5,527.5c55.7,195,92.8,416.5,111.5,664.5\nc11.3,139.3,17,290.7,17,454c0,28,1.7,43,3.3,45l0," + (midHeight + 9) + "\nc-3,4,-3.3,16.7,-3.3,38c0,162,-5.7,313.7,-17,455c-18.7,248,-55.8,469.3,-111.5,664\nc-55.7,194.7,-131.8,370.3,-228.5,527c-20.7,34.7,-41.7,66.3,-63,95c-2,3.3,-4,7,-6,11\nc0,7.3,5.7,11,17,11c0,0,11,0,11,0c9.3,0,14.3,-0.3,15,-1c5.3,-5.3,10.3,-11,15,-17\nc242.7,-294.7,395.3,-681.7,458,-1161c21.3,-164.7,33.3,-350.7,36,-558\nl0,-" + (midHeight + 144) + "c-2,-159.3,-10,-310.7,-24,-454c-53.3,-528,-210,-949.7,\n-470,-1265c-4.7,-6,-9.7,-11.7,-15,-17c-0.7,-0.7,-6.7,-1,-18,-1z";
        default:
          throw new Error("Unknown stretchy delimiter.");
      }
    };
    DocumentFragment = class {
      // Never used; needed for satisfying interface.
      constructor(children) {
        this.children = void 0;
        this.classes = void 0;
        this.height = void 0;
        this.depth = void 0;
        this.maxFontSize = void 0;
        this.style = void 0;
        this.children = children;
        this.classes = [];
        this.height = 0;
        this.depth = 0;
        this.maxFontSize = 0;
        this.style = {};
      }
      hasClass(className) {
        return this.classes.includes(className);
      }
      /** Convert the fragment into a node. */
      toNode() {
        var frag = document.createDocumentFragment();
        for (var i2 = 0; i2 < this.children.length; i2++) {
          frag.appendChild(this.children[i2].toNode());
        }
        return frag;
      }
      /** Convert the fragment into HTML markup. */
      toMarkup() {
        var markup = "";
        for (var i2 = 0; i2 < this.children.length; i2++) {
          markup += this.children[i2].toMarkup();
        }
        return markup;
      }
      /**
       * Converts the math node into a string, similar to innerText. Applies to
       * MathDomNode's only.
       */
      toText() {
        return this.children.map((child) => {
          if (isMathDomNode(child)) {
            return child.toText();
          }
          throw new Error("Expected MathDomNode with toText, got " + child.constructor.name);
        }).join("");
      }
    };
    ptPerUnit = {
      // https://en.wikibooks.org/wiki/LaTeX/Lengths and
      // https://tex.stackexchange.com/a/8263
      "pt": 1,
      // TeX point
      "mm": 7227 / 2540,
      // millimeter
      "cm": 7227 / 254,
      // centimeter
      "in": 72.27,
      // inch
      "bp": 803 / 800,
      // big (PostScript) points
      "pc": 12,
      // pica
      "dd": 1238 / 1157,
      // didot
      "cc": 14856 / 1157,
      // cicero (12 didot)
      "nd": 685 / 642,
      // new didot
      "nc": 1370 / 107,
      // new cicero (12 new didot)
      "sp": 1 / 65536,
      // scaled point (TeX's internal smallest unit)
      // https://tex.stackexchange.com/a/41371
      "px": 803 / 800
      // \pdfpxdimen defaults to 1 bp in pdfTeX and LuaTeX
    };
    relativeUnit = {
      "ex": true,
      "em": true,
      "mu": true
    };
    validUnit = function validUnit2(unit) {
      if (typeof unit !== "string") {
        unit = unit.unit;
      }
      return unit in ptPerUnit || unit in relativeUnit || unit === "ex";
    };
    calculateSize = function calculateSize2(sizeValue, options) {
      var scale;
      if (sizeValue.unit in ptPerUnit) {
        scale = ptPerUnit[sizeValue.unit] / options.fontMetrics().ptPerEm / options.sizeMultiplier;
      } else if (sizeValue.unit === "mu") {
        scale = options.fontMetrics().cssEmPerMu;
      } else {
        var unitOptions;
        if (options.style.isTight()) {
          unitOptions = options.havingStyle(options.style.text());
        } else {
          unitOptions = options;
        }
        if (sizeValue.unit === "ex") {
          scale = unitOptions.fontMetrics().xHeight;
        } else if (sizeValue.unit === "em") {
          scale = unitOptions.fontMetrics().quad;
        } else {
          throw new ParseError("Invalid unit: '" + sizeValue.unit + "'");
        }
        if (unitOptions !== options) {
          scale *= unitOptions.sizeMultiplier / options.sizeMultiplier;
        }
      }
      return Math.min(sizeValue.number * scale, options.maxSize);
    };
    makeEm = function makeEm2(n) {
      return +n.toFixed(4) + "em";
    };
    createClass = function createClass2(classes) {
      return classes.filter((cls) => cls).join(" ");
    };
    cssStyleToString = function cssStyleToString2(style) {
      var styles2 = "";
      for (var key2 of Object.keys(style)) {
        var value = style[key2];
        if (value !== void 0) {
          styles2 += hyphenate(key2) + ":" + value + ";";
        }
      }
      return styles2;
    };
    initNode = function initNode2(classes, options, style) {
      this.classes = classes || [];
      this.attributes = {};
      this.height = 0;
      this.depth = 0;
      this.maxFontSize = 0;
      this.style = style || {};
      if (options) {
        if (options.style.isTight()) {
          this.classes.push("mtight");
        }
        var color = options.getColor();
        if (color) {
          this.style.color = color;
        }
      }
    };
    toNode = function toNode2(tagName) {
      var node2 = document.createElement(tagName);
      node2.className = createClass(this.classes);
      Object.assign(node2.style, this.style);
      for (var attr of Object.keys(this.attributes)) {
        node2.setAttribute(attr, this.attributes[attr]);
      }
      for (var i2 = 0; i2 < this.children.length; i2++) {
        node2.appendChild(this.children[i2].toNode());
      }
      return node2;
    };
    invalidAttributeNameRegex = /[\s"'>/=\x00-\x1f]/;
    toMarkup = function toMarkup2(tagName) {
      var markup = "<" + tagName;
      if (this.classes.length) {
        markup += ' class="' + escape(createClass(this.classes)) + '"';
      }
      var styles2 = cssStyleToString(this.style);
      if (styles2) {
        markup += ' style="' + escape(styles2) + '"';
      }
      for (var attr of Object.keys(this.attributes)) {
        if (invalidAttributeNameRegex.test(attr)) {
          throw new ParseError("Invalid attribute name '" + attr + "'");
        }
        markup += " " + attr + '="' + escape(this.attributes[attr]) + '"';
      }
      markup += ">";
      for (var i2 = 0; i2 < this.children.length; i2++) {
        markup += this.children[i2].toMarkup();
      }
      markup += "</" + tagName + ">";
      return markup;
    };
    Span = class {
      constructor(classes, children, options, style) {
        this.children = void 0;
        this.attributes = void 0;
        this.classes = void 0;
        this.height = void 0;
        this.depth = void 0;
        this.width = void 0;
        this.maxFontSize = void 0;
        this.style = void 0;
        this.italic = void 0;
        initNode.call(this, classes, options, style);
        this.children = children || [];
      }
      /**
       * Sets an arbitrary attribute on the span. Warning: use this wisely. Not
       * all browsers support attributes the same, and having too many custom
       * attributes is probably bad.
       */
      setAttribute(attribute, value) {
        this.attributes[attribute] = value;
      }
      hasClass(className) {
        return this.classes.includes(className);
      }
      toNode() {
        return toNode.call(this, "span");
      }
      toMarkup() {
        return toMarkup.call(this, "span");
      }
    };
    Anchor = class {
      constructor(href, classes, children, options) {
        this.children = void 0;
        this.attributes = void 0;
        this.classes = void 0;
        this.height = void 0;
        this.depth = void 0;
        this.maxFontSize = void 0;
        this.style = void 0;
        initNode.call(this, classes, options);
        this.children = children || [];
        this.setAttribute("href", href);
      }
      setAttribute(attribute, value) {
        this.attributes[attribute] = value;
      }
      hasClass(className) {
        return this.classes.includes(className);
      }
      toNode() {
        return toNode.call(this, "a");
      }
      toMarkup() {
        return toMarkup.call(this, "a");
      }
    };
    Img = class {
      constructor(src, alt, style) {
        this.src = void 0;
        this.alt = void 0;
        this.classes = void 0;
        this.height = void 0;
        this.depth = void 0;
        this.maxFontSize = void 0;
        this.style = void 0;
        this.alt = alt;
        this.src = src;
        this.classes = ["mord"];
        this.height = 0;
        this.depth = 0;
        this.maxFontSize = 0;
        this.style = style;
      }
      hasClass(className) {
        return this.classes.includes(className);
      }
      toNode() {
        var node2 = document.createElement("img");
        node2.src = this.src;
        node2.alt = this.alt;
        node2.className = "mord";
        Object.assign(node2.style, this.style);
        return node2;
      }
      toMarkup() {
        var markup = '<img src="' + escape(this.src) + '"' + (' alt="' + escape(this.alt) + '"');
        var styles2 = cssStyleToString(this.style);
        if (styles2) {
          markup += ' style="' + escape(styles2) + '"';
        }
        markup += "'/>";
        return markup;
      }
    };
    iCombinations = {
      "\xEE": "\u0131\u0302",
      "\xEF": "\u0131\u0308",
      "\xED": "\u0131\u0301",
      // 'ī': '\u0131\u0304', // enable when we add Extended Latin
      "\xEC": "\u0131\u0300"
    };
    SymbolNode = class {
      constructor(text2, height, depth, italic2, skew, width, classes, style) {
        this.text = void 0;
        this.height = void 0;
        this.depth = void 0;
        this.italic = void 0;
        this.skew = void 0;
        this.width = void 0;
        this.maxFontSize = void 0;
        this.classes = void 0;
        this.style = void 0;
        this.text = text2;
        this.height = height || 0;
        this.depth = depth || 0;
        this.italic = italic2 || 0;
        this.skew = skew || 0;
        this.width = width || 0;
        this.classes = classes || [];
        this.style = style || {};
        this.maxFontSize = 0;
        var script2 = scriptFromCodepoint(this.text.charCodeAt(0));
        if (script2) {
          this.classes.push(script2 + "_fallback");
        }
        if (/[îïíì]/.test(this.text)) {
          this.text = iCombinations[this.text];
        }
      }
      hasClass(className) {
        return this.classes.includes(className);
      }
      /**
       * Creates a text node or span from a symbol node. Note that a span is only
       * created if it is needed.
       */
      toNode() {
        var node2 = document.createTextNode(this.text);
        var span = null;
        if (this.italic > 0) {
          span = document.createElement("span");
          span.style.marginRight = makeEm(this.italic);
        }
        if (this.classes.length > 0) {
          span = span || document.createElement("span");
          span.className = createClass(this.classes);
        }
        if (Object.keys(this.style).length > 0) {
          span = span || document.createElement("span");
          Object.assign(span.style, this.style);
        }
        if (span) {
          span.appendChild(node2);
          return span;
        } else {
          return node2;
        }
      }
      /**
       * Creates markup for a symbol node.
       */
      toMarkup() {
        var needsSpan = false;
        var markup = "<span";
        if (this.classes.length) {
          needsSpan = true;
          markup += ' class="';
          markup += escape(createClass(this.classes));
          markup += '"';
        }
        var styles2 = "";
        if (this.italic > 0) {
          styles2 += "margin-right:" + makeEm(this.italic) + ";";
        }
        styles2 += cssStyleToString(this.style);
        if (styles2) {
          needsSpan = true;
          markup += ' style="' + escape(styles2) + '"';
        }
        var escaped = escape(this.text);
        if (needsSpan) {
          markup += ">";
          markup += escaped;
          markup += "</span>";
          return markup;
        } else {
          return escaped;
        }
      }
    };
    SvgNode = class {
      constructor(children, attributes) {
        this.children = void 0;
        this.attributes = void 0;
        this.children = children || [];
        this.attributes = attributes || {};
      }
      toNode() {
        var svgNS = "http://www.w3.org/2000/svg";
        var node2 = document.createElementNS(svgNS, "svg");
        for (var attr of Object.keys(this.attributes)) {
          node2.setAttribute(attr, this.attributes[attr]);
        }
        for (var i2 = 0; i2 < this.children.length; i2++) {
          node2.appendChild(this.children[i2].toNode());
        }
        return node2;
      }
      toMarkup() {
        var markup = '<svg xmlns="http://www.w3.org/2000/svg"';
        for (var attr of Object.keys(this.attributes)) {
          markup += " " + attr + '="' + escape(this.attributes[attr]) + '"';
        }
        markup += ">";
        for (var i2 = 0; i2 < this.children.length; i2++) {
          markup += this.children[i2].toMarkup();
        }
        markup += "</svg>";
        return markup;
      }
    };
    PathNode = class {
      constructor(pathName, alternate) {
        this.pathName = void 0;
        this.alternate = void 0;
        this.pathName = pathName;
        this.alternate = alternate;
      }
      toNode() {
        var svgNS = "http://www.w3.org/2000/svg";
        var node2 = document.createElementNS(svgNS, "path");
        if (this.alternate) {
          node2.setAttribute("d", this.alternate);
        } else {
          node2.setAttribute("d", path[this.pathName]);
        }
        return node2;
      }
      toMarkup() {
        if (this.alternate) {
          return '<path d="' + escape(this.alternate) + '"/>';
        } else {
          return '<path d="' + escape(path[this.pathName]) + '"/>';
        }
      }
    };
    LineNode = class {
      constructor(attributes) {
        this.attributes = void 0;
        this.attributes = attributes || {};
      }
      toNode() {
        var svgNS = "http://www.w3.org/2000/svg";
        var node2 = document.createElementNS(svgNS, "line");
        for (var attr of Object.keys(this.attributes)) {
          node2.setAttribute(attr, this.attributes[attr]);
        }
        return node2;
      }
      toMarkup() {
        var markup = "<line";
        for (var attr of Object.keys(this.attributes)) {
          markup += " " + attr + '="' + escape(this.attributes[attr]) + '"';
        }
        markup += "/>";
        return markup;
      }
    };
    hasHtmlDomChildren = (node2) => node2 instanceof Span || node2 instanceof Anchor || node2 instanceof DocumentFragment;
    fontMetricsData = {
      "AMS-Regular": {
        "32": [0, 0, 0, 0, 0.25],
        "65": [0, 0.68889, 0, 0, 0.72222],
        "66": [0, 0.68889, 0, 0, 0.66667],
        "67": [0, 0.68889, 0, 0, 0.72222],
        "68": [0, 0.68889, 0, 0, 0.72222],
        "69": [0, 0.68889, 0, 0, 0.66667],
        "70": [0, 0.68889, 0, 0, 0.61111],
        "71": [0, 0.68889, 0, 0, 0.77778],
        "72": [0, 0.68889, 0, 0, 0.77778],
        "73": [0, 0.68889, 0, 0, 0.38889],
        "74": [0.16667, 0.68889, 0, 0, 0.5],
        "75": [0, 0.68889, 0, 0, 0.77778],
        "76": [0, 0.68889, 0, 0, 0.66667],
        "77": [0, 0.68889, 0, 0, 0.94445],
        "78": [0, 0.68889, 0, 0, 0.72222],
        "79": [0.16667, 0.68889, 0, 0, 0.77778],
        "80": [0, 0.68889, 0, 0, 0.61111],
        "81": [0.16667, 0.68889, 0, 0, 0.77778],
        "82": [0, 0.68889, 0, 0, 0.72222],
        "83": [0, 0.68889, 0, 0, 0.55556],
        "84": [0, 0.68889, 0, 0, 0.66667],
        "85": [0, 0.68889, 0, 0, 0.72222],
        "86": [0, 0.68889, 0, 0, 0.72222],
        "87": [0, 0.68889, 0, 0, 1],
        "88": [0, 0.68889, 0, 0, 0.72222],
        "89": [0, 0.68889, 0, 0, 0.72222],
        "90": [0, 0.68889, 0, 0, 0.66667],
        "107": [0, 0.68889, 0, 0, 0.55556],
        "160": [0, 0, 0, 0, 0.25],
        "165": [0, 0.675, 0.025, 0, 0.75],
        "174": [0.15559, 0.69224, 0, 0, 0.94666],
        "240": [0, 0.68889, 0, 0, 0.55556],
        "295": [0, 0.68889, 0, 0, 0.54028],
        "710": [0, 0.825, 0, 0, 2.33334],
        "732": [0, 0.9, 0, 0, 2.33334],
        "770": [0, 0.825, 0, 0, 2.33334],
        "771": [0, 0.9, 0, 0, 2.33334],
        "989": [0.08167, 0.58167, 0, 0, 0.77778],
        "1008": [0, 0.43056, 0.04028, 0, 0.66667],
        "8245": [0, 0.54986, 0, 0, 0.275],
        "8463": [0, 0.68889, 0, 0, 0.54028],
        "8487": [0, 0.68889, 0, 0, 0.72222],
        "8498": [0, 0.68889, 0, 0, 0.55556],
        "8502": [0, 0.68889, 0, 0, 0.66667],
        "8503": [0, 0.68889, 0, 0, 0.44445],
        "8504": [0, 0.68889, 0, 0, 0.66667],
        "8513": [0, 0.68889, 0, 0, 0.63889],
        "8592": [-0.03598, 0.46402, 0, 0, 0.5],
        "8594": [-0.03598, 0.46402, 0, 0, 0.5],
        "8602": [-0.13313, 0.36687, 0, 0, 1],
        "8603": [-0.13313, 0.36687, 0, 0, 1],
        "8606": [0.01354, 0.52239, 0, 0, 1],
        "8608": [0.01354, 0.52239, 0, 0, 1],
        "8610": [0.01354, 0.52239, 0, 0, 1.11111],
        "8611": [0.01354, 0.52239, 0, 0, 1.11111],
        "8619": [0, 0.54986, 0, 0, 1],
        "8620": [0, 0.54986, 0, 0, 1],
        "8621": [-0.13313, 0.37788, 0, 0, 1.38889],
        "8622": [-0.13313, 0.36687, 0, 0, 1],
        "8624": [0, 0.69224, 0, 0, 0.5],
        "8625": [0, 0.69224, 0, 0, 0.5],
        "8630": [0, 0.43056, 0, 0, 1],
        "8631": [0, 0.43056, 0, 0, 1],
        "8634": [0.08198, 0.58198, 0, 0, 0.77778],
        "8635": [0.08198, 0.58198, 0, 0, 0.77778],
        "8638": [0.19444, 0.69224, 0, 0, 0.41667],
        "8639": [0.19444, 0.69224, 0, 0, 0.41667],
        "8642": [0.19444, 0.69224, 0, 0, 0.41667],
        "8643": [0.19444, 0.69224, 0, 0, 0.41667],
        "8644": [0.1808, 0.675, 0, 0, 1],
        "8646": [0.1808, 0.675, 0, 0, 1],
        "8647": [0.1808, 0.675, 0, 0, 1],
        "8648": [0.19444, 0.69224, 0, 0, 0.83334],
        "8649": [0.1808, 0.675, 0, 0, 1],
        "8650": [0.19444, 0.69224, 0, 0, 0.83334],
        "8651": [0.01354, 0.52239, 0, 0, 1],
        "8652": [0.01354, 0.52239, 0, 0, 1],
        "8653": [-0.13313, 0.36687, 0, 0, 1],
        "8654": [-0.13313, 0.36687, 0, 0, 1],
        "8655": [-0.13313, 0.36687, 0, 0, 1],
        "8666": [0.13667, 0.63667, 0, 0, 1],
        "8667": [0.13667, 0.63667, 0, 0, 1],
        "8669": [-0.13313, 0.37788, 0, 0, 1],
        "8672": [-0.064, 0.437, 0, 0, 1.334],
        "8674": [-0.064, 0.437, 0, 0, 1.334],
        "8705": [0, 0.825, 0, 0, 0.5],
        "8708": [0, 0.68889, 0, 0, 0.55556],
        "8709": [0.08167, 0.58167, 0, 0, 0.77778],
        "8717": [0, 0.43056, 0, 0, 0.42917],
        "8722": [-0.03598, 0.46402, 0, 0, 0.5],
        "8724": [0.08198, 0.69224, 0, 0, 0.77778],
        "8726": [0.08167, 0.58167, 0, 0, 0.77778],
        "8733": [0, 0.69224, 0, 0, 0.77778],
        "8736": [0, 0.69224, 0, 0, 0.72222],
        "8737": [0, 0.69224, 0, 0, 0.72222],
        "8738": [0.03517, 0.52239, 0, 0, 0.72222],
        "8739": [0.08167, 0.58167, 0, 0, 0.22222],
        "8740": [0.25142, 0.74111, 0, 0, 0.27778],
        "8741": [0.08167, 0.58167, 0, 0, 0.38889],
        "8742": [0.25142, 0.74111, 0, 0, 0.5],
        "8756": [0, 0.69224, 0, 0, 0.66667],
        "8757": [0, 0.69224, 0, 0, 0.66667],
        "8764": [-0.13313, 0.36687, 0, 0, 0.77778],
        "8765": [-0.13313, 0.37788, 0, 0, 0.77778],
        "8769": [-0.13313, 0.36687, 0, 0, 0.77778],
        "8770": [-0.03625, 0.46375, 0, 0, 0.77778],
        "8774": [0.30274, 0.79383, 0, 0, 0.77778],
        "8776": [-0.01688, 0.48312, 0, 0, 0.77778],
        "8778": [0.08167, 0.58167, 0, 0, 0.77778],
        "8782": [0.06062, 0.54986, 0, 0, 0.77778],
        "8783": [0.06062, 0.54986, 0, 0, 0.77778],
        "8785": [0.08198, 0.58198, 0, 0, 0.77778],
        "8786": [0.08198, 0.58198, 0, 0, 0.77778],
        "8787": [0.08198, 0.58198, 0, 0, 0.77778],
        "8790": [0, 0.69224, 0, 0, 0.77778],
        "8791": [0.22958, 0.72958, 0, 0, 0.77778],
        "8796": [0.08198, 0.91667, 0, 0, 0.77778],
        "8806": [0.25583, 0.75583, 0, 0, 0.77778],
        "8807": [0.25583, 0.75583, 0, 0, 0.77778],
        "8808": [0.25142, 0.75726, 0, 0, 0.77778],
        "8809": [0.25142, 0.75726, 0, 0, 0.77778],
        "8812": [0.25583, 0.75583, 0, 0, 0.5],
        "8814": [0.20576, 0.70576, 0, 0, 0.77778],
        "8815": [0.20576, 0.70576, 0, 0, 0.77778],
        "8816": [0.30274, 0.79383, 0, 0, 0.77778],
        "8817": [0.30274, 0.79383, 0, 0, 0.77778],
        "8818": [0.22958, 0.72958, 0, 0, 0.77778],
        "8819": [0.22958, 0.72958, 0, 0, 0.77778],
        "8822": [0.1808, 0.675, 0, 0, 0.77778],
        "8823": [0.1808, 0.675, 0, 0, 0.77778],
        "8828": [0.13667, 0.63667, 0, 0, 0.77778],
        "8829": [0.13667, 0.63667, 0, 0, 0.77778],
        "8830": [0.22958, 0.72958, 0, 0, 0.77778],
        "8831": [0.22958, 0.72958, 0, 0, 0.77778],
        "8832": [0.20576, 0.70576, 0, 0, 0.77778],
        "8833": [0.20576, 0.70576, 0, 0, 0.77778],
        "8840": [0.30274, 0.79383, 0, 0, 0.77778],
        "8841": [0.30274, 0.79383, 0, 0, 0.77778],
        "8842": [0.13597, 0.63597, 0, 0, 0.77778],
        "8843": [0.13597, 0.63597, 0, 0, 0.77778],
        "8847": [0.03517, 0.54986, 0, 0, 0.77778],
        "8848": [0.03517, 0.54986, 0, 0, 0.77778],
        "8858": [0.08198, 0.58198, 0, 0, 0.77778],
        "8859": [0.08198, 0.58198, 0, 0, 0.77778],
        "8861": [0.08198, 0.58198, 0, 0, 0.77778],
        "8862": [0, 0.675, 0, 0, 0.77778],
        "8863": [0, 0.675, 0, 0, 0.77778],
        "8864": [0, 0.675, 0, 0, 0.77778],
        "8865": [0, 0.675, 0, 0, 0.77778],
        "8872": [0, 0.69224, 0, 0, 0.61111],
        "8873": [0, 0.69224, 0, 0, 0.72222],
        "8874": [0, 0.69224, 0, 0, 0.88889],
        "8876": [0, 0.68889, 0, 0, 0.61111],
        "8877": [0, 0.68889, 0, 0, 0.61111],
        "8878": [0, 0.68889, 0, 0, 0.72222],
        "8879": [0, 0.68889, 0, 0, 0.72222],
        "8882": [0.03517, 0.54986, 0, 0, 0.77778],
        "8883": [0.03517, 0.54986, 0, 0, 0.77778],
        "8884": [0.13667, 0.63667, 0, 0, 0.77778],
        "8885": [0.13667, 0.63667, 0, 0, 0.77778],
        "8888": [0, 0.54986, 0, 0, 1.11111],
        "8890": [0.19444, 0.43056, 0, 0, 0.55556],
        "8891": [0.19444, 0.69224, 0, 0, 0.61111],
        "8892": [0.19444, 0.69224, 0, 0, 0.61111],
        "8901": [0, 0.54986, 0, 0, 0.27778],
        "8903": [0.08167, 0.58167, 0, 0, 0.77778],
        "8905": [0.08167, 0.58167, 0, 0, 0.77778],
        "8906": [0.08167, 0.58167, 0, 0, 0.77778],
        "8907": [0, 0.69224, 0, 0, 0.77778],
        "8908": [0, 0.69224, 0, 0, 0.77778],
        "8909": [-0.03598, 0.46402, 0, 0, 0.77778],
        "8910": [0, 0.54986, 0, 0, 0.76042],
        "8911": [0, 0.54986, 0, 0, 0.76042],
        "8912": [0.03517, 0.54986, 0, 0, 0.77778],
        "8913": [0.03517, 0.54986, 0, 0, 0.77778],
        "8914": [0, 0.54986, 0, 0, 0.66667],
        "8915": [0, 0.54986, 0, 0, 0.66667],
        "8916": [0, 0.69224, 0, 0, 0.66667],
        "8918": [0.0391, 0.5391, 0, 0, 0.77778],
        "8919": [0.0391, 0.5391, 0, 0, 0.77778],
        "8920": [0.03517, 0.54986, 0, 0, 1.33334],
        "8921": [0.03517, 0.54986, 0, 0, 1.33334],
        "8922": [0.38569, 0.88569, 0, 0, 0.77778],
        "8923": [0.38569, 0.88569, 0, 0, 0.77778],
        "8926": [0.13667, 0.63667, 0, 0, 0.77778],
        "8927": [0.13667, 0.63667, 0, 0, 0.77778],
        "8928": [0.30274, 0.79383, 0, 0, 0.77778],
        "8929": [0.30274, 0.79383, 0, 0, 0.77778],
        "8934": [0.23222, 0.74111, 0, 0, 0.77778],
        "8935": [0.23222, 0.74111, 0, 0, 0.77778],
        "8936": [0.23222, 0.74111, 0, 0, 0.77778],
        "8937": [0.23222, 0.74111, 0, 0, 0.77778],
        "8938": [0.20576, 0.70576, 0, 0, 0.77778],
        "8939": [0.20576, 0.70576, 0, 0, 0.77778],
        "8940": [0.30274, 0.79383, 0, 0, 0.77778],
        "8941": [0.30274, 0.79383, 0, 0, 0.77778],
        "8994": [0.19444, 0.69224, 0, 0, 0.77778],
        "8995": [0.19444, 0.69224, 0, 0, 0.77778],
        "9416": [0.15559, 0.69224, 0, 0, 0.90222],
        "9484": [0, 0.69224, 0, 0, 0.5],
        "9488": [0, 0.69224, 0, 0, 0.5],
        "9492": [0, 0.37788, 0, 0, 0.5],
        "9496": [0, 0.37788, 0, 0, 0.5],
        "9585": [0.19444, 0.68889, 0, 0, 0.88889],
        "9586": [0.19444, 0.74111, 0, 0, 0.88889],
        "9632": [0, 0.675, 0, 0, 0.77778],
        "9633": [0, 0.675, 0, 0, 0.77778],
        "9650": [0, 0.54986, 0, 0, 0.72222],
        "9651": [0, 0.54986, 0, 0, 0.72222],
        "9654": [0.03517, 0.54986, 0, 0, 0.77778],
        "9660": [0, 0.54986, 0, 0, 0.72222],
        "9661": [0, 0.54986, 0, 0, 0.72222],
        "9664": [0.03517, 0.54986, 0, 0, 0.77778],
        "9674": [0.11111, 0.69224, 0, 0, 0.66667],
        "9733": [0.19444, 0.69224, 0, 0, 0.94445],
        "10003": [0, 0.69224, 0, 0, 0.83334],
        "10016": [0, 0.69224, 0, 0, 0.83334],
        "10731": [0.11111, 0.69224, 0, 0, 0.66667],
        "10846": [0.19444, 0.75583, 0, 0, 0.61111],
        "10877": [0.13667, 0.63667, 0, 0, 0.77778],
        "10878": [0.13667, 0.63667, 0, 0, 0.77778],
        "10885": [0.25583, 0.75583, 0, 0, 0.77778],
        "10886": [0.25583, 0.75583, 0, 0, 0.77778],
        "10887": [0.13597, 0.63597, 0, 0, 0.77778],
        "10888": [0.13597, 0.63597, 0, 0, 0.77778],
        "10889": [0.26167, 0.75726, 0, 0, 0.77778],
        "10890": [0.26167, 0.75726, 0, 0, 0.77778],
        "10891": [0.48256, 0.98256, 0, 0, 0.77778],
        "10892": [0.48256, 0.98256, 0, 0, 0.77778],
        "10901": [0.13667, 0.63667, 0, 0, 0.77778],
        "10902": [0.13667, 0.63667, 0, 0, 0.77778],
        "10933": [0.25142, 0.75726, 0, 0, 0.77778],
        "10934": [0.25142, 0.75726, 0, 0, 0.77778],
        "10935": [0.26167, 0.75726, 0, 0, 0.77778],
        "10936": [0.26167, 0.75726, 0, 0, 0.77778],
        "10937": [0.26167, 0.75726, 0, 0, 0.77778],
        "10938": [0.26167, 0.75726, 0, 0, 0.77778],
        "10949": [0.25583, 0.75583, 0, 0, 0.77778],
        "10950": [0.25583, 0.75583, 0, 0, 0.77778],
        "10955": [0.28481, 0.79383, 0, 0, 0.77778],
        "10956": [0.28481, 0.79383, 0, 0, 0.77778],
        "57350": [0.08167, 0.58167, 0, 0, 0.22222],
        "57351": [0.08167, 0.58167, 0, 0, 0.38889],
        "57352": [0.08167, 0.58167, 0, 0, 0.77778],
        "57353": [0, 0.43056, 0.04028, 0, 0.66667],
        "57356": [0.25142, 0.75726, 0, 0, 0.77778],
        "57357": [0.25142, 0.75726, 0, 0, 0.77778],
        "57358": [0.41951, 0.91951, 0, 0, 0.77778],
        "57359": [0.30274, 0.79383, 0, 0, 0.77778],
        "57360": [0.30274, 0.79383, 0, 0, 0.77778],
        "57361": [0.41951, 0.91951, 0, 0, 0.77778],
        "57366": [0.25142, 0.75726, 0, 0, 0.77778],
        "57367": [0.25142, 0.75726, 0, 0, 0.77778],
        "57368": [0.25142, 0.75726, 0, 0, 0.77778],
        "57369": [0.25142, 0.75726, 0, 0, 0.77778],
        "57370": [0.13597, 0.63597, 0, 0, 0.77778],
        "57371": [0.13597, 0.63597, 0, 0, 0.77778]
      },
      "Caligraphic-Regular": {
        "32": [0, 0, 0, 0, 0.25],
        "65": [0, 0.68333, 0, 0.19445, 0.79847],
        "66": [0, 0.68333, 0.03041, 0.13889, 0.65681],
        "67": [0, 0.68333, 0.05834, 0.13889, 0.52653],
        "68": [0, 0.68333, 0.02778, 0.08334, 0.77139],
        "69": [0, 0.68333, 0.08944, 0.11111, 0.52778],
        "70": [0, 0.68333, 0.09931, 0.11111, 0.71875],
        "71": [0.09722, 0.68333, 0.0593, 0.11111, 0.59487],
        "72": [0, 0.68333, 965e-5, 0.11111, 0.84452],
        "73": [0, 0.68333, 0.07382, 0, 0.54452],
        "74": [0.09722, 0.68333, 0.18472, 0.16667, 0.67778],
        "75": [0, 0.68333, 0.01445, 0.05556, 0.76195],
        "76": [0, 0.68333, 0, 0.13889, 0.68972],
        "77": [0, 0.68333, 0, 0.13889, 1.2009],
        "78": [0, 0.68333, 0.14736, 0.08334, 0.82049],
        "79": [0, 0.68333, 0.02778, 0.11111, 0.79611],
        "80": [0, 0.68333, 0.08222, 0.08334, 0.69556],
        "81": [0.09722, 0.68333, 0, 0.11111, 0.81667],
        "82": [0, 0.68333, 0, 0.08334, 0.8475],
        "83": [0, 0.68333, 0.075, 0.13889, 0.60556],
        "84": [0, 0.68333, 0.25417, 0, 0.54464],
        "85": [0, 0.68333, 0.09931, 0.08334, 0.62583],
        "86": [0, 0.68333, 0.08222, 0, 0.61278],
        "87": [0, 0.68333, 0.08222, 0.08334, 0.98778],
        "88": [0, 0.68333, 0.14643, 0.13889, 0.7133],
        "89": [0.09722, 0.68333, 0.08222, 0.08334, 0.66834],
        "90": [0, 0.68333, 0.07944, 0.13889, 0.72473],
        "160": [0, 0, 0, 0, 0.25]
      },
      "Fraktur-Regular": {
        "32": [0, 0, 0, 0, 0.25],
        "33": [0, 0.69141, 0, 0, 0.29574],
        "34": [0, 0.69141, 0, 0, 0.21471],
        "38": [0, 0.69141, 0, 0, 0.73786],
        "39": [0, 0.69141, 0, 0, 0.21201],
        "40": [0.24982, 0.74947, 0, 0, 0.38865],
        "41": [0.24982, 0.74947, 0, 0, 0.38865],
        "42": [0, 0.62119, 0, 0, 0.27764],
        "43": [0.08319, 0.58283, 0, 0, 0.75623],
        "44": [0, 0.10803, 0, 0, 0.27764],
        "45": [0.08319, 0.58283, 0, 0, 0.75623],
        "46": [0, 0.10803, 0, 0, 0.27764],
        "47": [0.24982, 0.74947, 0, 0, 0.50181],
        "48": [0, 0.47534, 0, 0, 0.50181],
        "49": [0, 0.47534, 0, 0, 0.50181],
        "50": [0, 0.47534, 0, 0, 0.50181],
        "51": [0.18906, 0.47534, 0, 0, 0.50181],
        "52": [0.18906, 0.47534, 0, 0, 0.50181],
        "53": [0.18906, 0.47534, 0, 0, 0.50181],
        "54": [0, 0.69141, 0, 0, 0.50181],
        "55": [0.18906, 0.47534, 0, 0, 0.50181],
        "56": [0, 0.69141, 0, 0, 0.50181],
        "57": [0.18906, 0.47534, 0, 0, 0.50181],
        "58": [0, 0.47534, 0, 0, 0.21606],
        "59": [0.12604, 0.47534, 0, 0, 0.21606],
        "61": [-0.13099, 0.36866, 0, 0, 0.75623],
        "63": [0, 0.69141, 0, 0, 0.36245],
        "65": [0, 0.69141, 0, 0, 0.7176],
        "66": [0, 0.69141, 0, 0, 0.88397],
        "67": [0, 0.69141, 0, 0, 0.61254],
        "68": [0, 0.69141, 0, 0, 0.83158],
        "69": [0, 0.69141, 0, 0, 0.66278],
        "70": [0.12604, 0.69141, 0, 0, 0.61119],
        "71": [0, 0.69141, 0, 0, 0.78539],
        "72": [0.06302, 0.69141, 0, 0, 0.7203],
        "73": [0, 0.69141, 0, 0, 0.55448],
        "74": [0.12604, 0.69141, 0, 0, 0.55231],
        "75": [0, 0.69141, 0, 0, 0.66845],
        "76": [0, 0.69141, 0, 0, 0.66602],
        "77": [0, 0.69141, 0, 0, 1.04953],
        "78": [0, 0.69141, 0, 0, 0.83212],
        "79": [0, 0.69141, 0, 0, 0.82699],
        "80": [0.18906, 0.69141, 0, 0, 0.82753],
        "81": [0.03781, 0.69141, 0, 0, 0.82699],
        "82": [0, 0.69141, 0, 0, 0.82807],
        "83": [0, 0.69141, 0, 0, 0.82861],
        "84": [0, 0.69141, 0, 0, 0.66899],
        "85": [0, 0.69141, 0, 0, 0.64576],
        "86": [0, 0.69141, 0, 0, 0.83131],
        "87": [0, 0.69141, 0, 0, 1.04602],
        "88": [0, 0.69141, 0, 0, 0.71922],
        "89": [0.18906, 0.69141, 0, 0, 0.83293],
        "90": [0.12604, 0.69141, 0, 0, 0.60201],
        "91": [0.24982, 0.74947, 0, 0, 0.27764],
        "93": [0.24982, 0.74947, 0, 0, 0.27764],
        "94": [0, 0.69141, 0, 0, 0.49965],
        "97": [0, 0.47534, 0, 0, 0.50046],
        "98": [0, 0.69141, 0, 0, 0.51315],
        "99": [0, 0.47534, 0, 0, 0.38946],
        "100": [0, 0.62119, 0, 0, 0.49857],
        "101": [0, 0.47534, 0, 0, 0.40053],
        "102": [0.18906, 0.69141, 0, 0, 0.32626],
        "103": [0.18906, 0.47534, 0, 0, 0.5037],
        "104": [0.18906, 0.69141, 0, 0, 0.52126],
        "105": [0, 0.69141, 0, 0, 0.27899],
        "106": [0, 0.69141, 0, 0, 0.28088],
        "107": [0, 0.69141, 0, 0, 0.38946],
        "108": [0, 0.69141, 0, 0, 0.27953],
        "109": [0, 0.47534, 0, 0, 0.76676],
        "110": [0, 0.47534, 0, 0, 0.52666],
        "111": [0, 0.47534, 0, 0, 0.48885],
        "112": [0.18906, 0.52396, 0, 0, 0.50046],
        "113": [0.18906, 0.47534, 0, 0, 0.48912],
        "114": [0, 0.47534, 0, 0, 0.38919],
        "115": [0, 0.47534, 0, 0, 0.44266],
        "116": [0, 0.62119, 0, 0, 0.33301],
        "117": [0, 0.47534, 0, 0, 0.5172],
        "118": [0, 0.52396, 0, 0, 0.5118],
        "119": [0, 0.52396, 0, 0, 0.77351],
        "120": [0.18906, 0.47534, 0, 0, 0.38865],
        "121": [0.18906, 0.47534, 0, 0, 0.49884],
        "122": [0.18906, 0.47534, 0, 0, 0.39054],
        "160": [0, 0, 0, 0, 0.25],
        "8216": [0, 0.69141, 0, 0, 0.21471],
        "8217": [0, 0.69141, 0, 0, 0.21471],
        "58112": [0, 0.62119, 0, 0, 0.49749],
        "58113": [0, 0.62119, 0, 0, 0.4983],
        "58114": [0.18906, 0.69141, 0, 0, 0.33328],
        "58115": [0.18906, 0.69141, 0, 0, 0.32923],
        "58116": [0.18906, 0.47534, 0, 0, 0.50343],
        "58117": [0, 0.69141, 0, 0, 0.33301],
        "58118": [0, 0.62119, 0, 0, 0.33409],
        "58119": [0, 0.47534, 0, 0, 0.50073]
      },
      "Main-Bold": {
        "32": [0, 0, 0, 0, 0.25],
        "33": [0, 0.69444, 0, 0, 0.35],
        "34": [0, 0.69444, 0, 0, 0.60278],
        "35": [0.19444, 0.69444, 0, 0, 0.95833],
        "36": [0.05556, 0.75, 0, 0, 0.575],
        "37": [0.05556, 0.75, 0, 0, 0.95833],
        "38": [0, 0.69444, 0, 0, 0.89444],
        "39": [0, 0.69444, 0, 0, 0.31944],
        "40": [0.25, 0.75, 0, 0, 0.44722],
        "41": [0.25, 0.75, 0, 0, 0.44722],
        "42": [0, 0.75, 0, 0, 0.575],
        "43": [0.13333, 0.63333, 0, 0, 0.89444],
        "44": [0.19444, 0.15556, 0, 0, 0.31944],
        "45": [0, 0.44444, 0, 0, 0.38333],
        "46": [0, 0.15556, 0, 0, 0.31944],
        "47": [0.25, 0.75, 0, 0, 0.575],
        "48": [0, 0.64444, 0, 0, 0.575],
        "49": [0, 0.64444, 0, 0, 0.575],
        "50": [0, 0.64444, 0, 0, 0.575],
        "51": [0, 0.64444, 0, 0, 0.575],
        "52": [0, 0.64444, 0, 0, 0.575],
        "53": [0, 0.64444, 0, 0, 0.575],
        "54": [0, 0.64444, 0, 0, 0.575],
        "55": [0, 0.64444, 0, 0, 0.575],
        "56": [0, 0.64444, 0, 0, 0.575],
        "57": [0, 0.64444, 0, 0, 0.575],
        "58": [0, 0.44444, 0, 0, 0.31944],
        "59": [0.19444, 0.44444, 0, 0, 0.31944],
        "60": [0.08556, 0.58556, 0, 0, 0.89444],
        "61": [-0.10889, 0.39111, 0, 0, 0.89444],
        "62": [0.08556, 0.58556, 0, 0, 0.89444],
        "63": [0, 0.69444, 0, 0, 0.54305],
        "64": [0, 0.69444, 0, 0, 0.89444],
        "65": [0, 0.68611, 0, 0, 0.86944],
        "66": [0, 0.68611, 0, 0, 0.81805],
        "67": [0, 0.68611, 0, 0, 0.83055],
        "68": [0, 0.68611, 0, 0, 0.88194],
        "69": [0, 0.68611, 0, 0, 0.75555],
        "70": [0, 0.68611, 0, 0, 0.72361],
        "71": [0, 0.68611, 0, 0, 0.90416],
        "72": [0, 0.68611, 0, 0, 0.9],
        "73": [0, 0.68611, 0, 0, 0.43611],
        "74": [0, 0.68611, 0, 0, 0.59444],
        "75": [0, 0.68611, 0, 0, 0.90138],
        "76": [0, 0.68611, 0, 0, 0.69166],
        "77": [0, 0.68611, 0, 0, 1.09166],
        "78": [0, 0.68611, 0, 0, 0.9],
        "79": [0, 0.68611, 0, 0, 0.86388],
        "80": [0, 0.68611, 0, 0, 0.78611],
        "81": [0.19444, 0.68611, 0, 0, 0.86388],
        "82": [0, 0.68611, 0, 0, 0.8625],
        "83": [0, 0.68611, 0, 0, 0.63889],
        "84": [0, 0.68611, 0, 0, 0.8],
        "85": [0, 0.68611, 0, 0, 0.88472],
        "86": [0, 0.68611, 0.01597, 0, 0.86944],
        "87": [0, 0.68611, 0.01597, 0, 1.18888],
        "88": [0, 0.68611, 0, 0, 0.86944],
        "89": [0, 0.68611, 0.02875, 0, 0.86944],
        "90": [0, 0.68611, 0, 0, 0.70277],
        "91": [0.25, 0.75, 0, 0, 0.31944],
        "92": [0.25, 0.75, 0, 0, 0.575],
        "93": [0.25, 0.75, 0, 0, 0.31944],
        "94": [0, 0.69444, 0, 0, 0.575],
        "95": [0.31, 0.13444, 0.03194, 0, 0.575],
        "97": [0, 0.44444, 0, 0, 0.55902],
        "98": [0, 0.69444, 0, 0, 0.63889],
        "99": [0, 0.44444, 0, 0, 0.51111],
        "100": [0, 0.69444, 0, 0, 0.63889],
        "101": [0, 0.44444, 0, 0, 0.52708],
        "102": [0, 0.69444, 0.10903, 0, 0.35139],
        "103": [0.19444, 0.44444, 0.01597, 0, 0.575],
        "104": [0, 0.69444, 0, 0, 0.63889],
        "105": [0, 0.69444, 0, 0, 0.31944],
        "106": [0.19444, 0.69444, 0, 0, 0.35139],
        "107": [0, 0.69444, 0, 0, 0.60694],
        "108": [0, 0.69444, 0, 0, 0.31944],
        "109": [0, 0.44444, 0, 0, 0.95833],
        "110": [0, 0.44444, 0, 0, 0.63889],
        "111": [0, 0.44444, 0, 0, 0.575],
        "112": [0.19444, 0.44444, 0, 0, 0.63889],
        "113": [0.19444, 0.44444, 0, 0, 0.60694],
        "114": [0, 0.44444, 0, 0, 0.47361],
        "115": [0, 0.44444, 0, 0, 0.45361],
        "116": [0, 0.63492, 0, 0, 0.44722],
        "117": [0, 0.44444, 0, 0, 0.63889],
        "118": [0, 0.44444, 0.01597, 0, 0.60694],
        "119": [0, 0.44444, 0.01597, 0, 0.83055],
        "120": [0, 0.44444, 0, 0, 0.60694],
        "121": [0.19444, 0.44444, 0.01597, 0, 0.60694],
        "122": [0, 0.44444, 0, 0, 0.51111],
        "123": [0.25, 0.75, 0, 0, 0.575],
        "124": [0.25, 0.75, 0, 0, 0.31944],
        "125": [0.25, 0.75, 0, 0, 0.575],
        "126": [0.35, 0.34444, 0, 0, 0.575],
        "160": [0, 0, 0, 0, 0.25],
        "163": [0, 0.69444, 0, 0, 0.86853],
        "168": [0, 0.69444, 0, 0, 0.575],
        "172": [0, 0.44444, 0, 0, 0.76666],
        "176": [0, 0.69444, 0, 0, 0.86944],
        "177": [0.13333, 0.63333, 0, 0, 0.89444],
        "184": [0.17014, 0, 0, 0, 0.51111],
        "198": [0, 0.68611, 0, 0, 1.04166],
        "215": [0.13333, 0.63333, 0, 0, 0.89444],
        "216": [0.04861, 0.73472, 0, 0, 0.89444],
        "223": [0, 0.69444, 0, 0, 0.59722],
        "230": [0, 0.44444, 0, 0, 0.83055],
        "247": [0.13333, 0.63333, 0, 0, 0.89444],
        "248": [0.09722, 0.54167, 0, 0, 0.575],
        "305": [0, 0.44444, 0, 0, 0.31944],
        "338": [0, 0.68611, 0, 0, 1.16944],
        "339": [0, 0.44444, 0, 0, 0.89444],
        "567": [0.19444, 0.44444, 0, 0, 0.35139],
        "710": [0, 0.69444, 0, 0, 0.575],
        "711": [0, 0.63194, 0, 0, 0.575],
        "713": [0, 0.59611, 0, 0, 0.575],
        "714": [0, 0.69444, 0, 0, 0.575],
        "715": [0, 0.69444, 0, 0, 0.575],
        "728": [0, 0.69444, 0, 0, 0.575],
        "729": [0, 0.69444, 0, 0, 0.31944],
        "730": [0, 0.69444, 0, 0, 0.86944],
        "732": [0, 0.69444, 0, 0, 0.575],
        "733": [0, 0.69444, 0, 0, 0.575],
        "915": [0, 0.68611, 0, 0, 0.69166],
        "916": [0, 0.68611, 0, 0, 0.95833],
        "920": [0, 0.68611, 0, 0, 0.89444],
        "923": [0, 0.68611, 0, 0, 0.80555],
        "926": [0, 0.68611, 0, 0, 0.76666],
        "928": [0, 0.68611, 0, 0, 0.9],
        "931": [0, 0.68611, 0, 0, 0.83055],
        "933": [0, 0.68611, 0, 0, 0.89444],
        "934": [0, 0.68611, 0, 0, 0.83055],
        "936": [0, 0.68611, 0, 0, 0.89444],
        "937": [0, 0.68611, 0, 0, 0.83055],
        "8211": [0, 0.44444, 0.03194, 0, 0.575],
        "8212": [0, 0.44444, 0.03194, 0, 1.14999],
        "8216": [0, 0.69444, 0, 0, 0.31944],
        "8217": [0, 0.69444, 0, 0, 0.31944],
        "8220": [0, 0.69444, 0, 0, 0.60278],
        "8221": [0, 0.69444, 0, 0, 0.60278],
        "8224": [0.19444, 0.69444, 0, 0, 0.51111],
        "8225": [0.19444, 0.69444, 0, 0, 0.51111],
        "8242": [0, 0.55556, 0, 0, 0.34444],
        "8407": [0, 0.72444, 0.15486, 0, 0.575],
        "8463": [0, 0.69444, 0, 0, 0.66759],
        "8465": [0, 0.69444, 0, 0, 0.83055],
        "8467": [0, 0.69444, 0, 0, 0.47361],
        "8472": [0.19444, 0.44444, 0, 0, 0.74027],
        "8476": [0, 0.69444, 0, 0, 0.83055],
        "8501": [0, 0.69444, 0, 0, 0.70277],
        "8592": [-0.10889, 0.39111, 0, 0, 1.14999],
        "8593": [0.19444, 0.69444, 0, 0, 0.575],
        "8594": [-0.10889, 0.39111, 0, 0, 1.14999],
        "8595": [0.19444, 0.69444, 0, 0, 0.575],
        "8596": [-0.10889, 0.39111, 0, 0, 1.14999],
        "8597": [0.25, 0.75, 0, 0, 0.575],
        "8598": [0.19444, 0.69444, 0, 0, 1.14999],
        "8599": [0.19444, 0.69444, 0, 0, 1.14999],
        "8600": [0.19444, 0.69444, 0, 0, 1.14999],
        "8601": [0.19444, 0.69444, 0, 0, 1.14999],
        "8636": [-0.10889, 0.39111, 0, 0, 1.14999],
        "8637": [-0.10889, 0.39111, 0, 0, 1.14999],
        "8640": [-0.10889, 0.39111, 0, 0, 1.14999],
        "8641": [-0.10889, 0.39111, 0, 0, 1.14999],
        "8656": [-0.10889, 0.39111, 0, 0, 1.14999],
        "8657": [0.19444, 0.69444, 0, 0, 0.70277],
        "8658": [-0.10889, 0.39111, 0, 0, 1.14999],
        "8659": [0.19444, 0.69444, 0, 0, 0.70277],
        "8660": [-0.10889, 0.39111, 0, 0, 1.14999],
        "8661": [0.25, 0.75, 0, 0, 0.70277],
        "8704": [0, 0.69444, 0, 0, 0.63889],
        "8706": [0, 0.69444, 0.06389, 0, 0.62847],
        "8707": [0, 0.69444, 0, 0, 0.63889],
        "8709": [0.05556, 0.75, 0, 0, 0.575],
        "8711": [0, 0.68611, 0, 0, 0.95833],
        "8712": [0.08556, 0.58556, 0, 0, 0.76666],
        "8715": [0.08556, 0.58556, 0, 0, 0.76666],
        "8722": [0.13333, 0.63333, 0, 0, 0.89444],
        "8723": [0.13333, 0.63333, 0, 0, 0.89444],
        "8725": [0.25, 0.75, 0, 0, 0.575],
        "8726": [0.25, 0.75, 0, 0, 0.575],
        "8727": [-0.02778, 0.47222, 0, 0, 0.575],
        "8728": [-0.02639, 0.47361, 0, 0, 0.575],
        "8729": [-0.02639, 0.47361, 0, 0, 0.575],
        "8730": [0.18, 0.82, 0, 0, 0.95833],
        "8733": [0, 0.44444, 0, 0, 0.89444],
        "8734": [0, 0.44444, 0, 0, 1.14999],
        "8736": [0, 0.69224, 0, 0, 0.72222],
        "8739": [0.25, 0.75, 0, 0, 0.31944],
        "8741": [0.25, 0.75, 0, 0, 0.575],
        "8743": [0, 0.55556, 0, 0, 0.76666],
        "8744": [0, 0.55556, 0, 0, 0.76666],
        "8745": [0, 0.55556, 0, 0, 0.76666],
        "8746": [0, 0.55556, 0, 0, 0.76666],
        "8747": [0.19444, 0.69444, 0.12778, 0, 0.56875],
        "8764": [-0.10889, 0.39111, 0, 0, 0.89444],
        "8768": [0.19444, 0.69444, 0, 0, 0.31944],
        "8771": [222e-5, 0.50222, 0, 0, 0.89444],
        "8773": [0.027, 0.638, 0, 0, 0.894],
        "8776": [0.02444, 0.52444, 0, 0, 0.89444],
        "8781": [222e-5, 0.50222, 0, 0, 0.89444],
        "8801": [222e-5, 0.50222, 0, 0, 0.89444],
        "8804": [0.19667, 0.69667, 0, 0, 0.89444],
        "8805": [0.19667, 0.69667, 0, 0, 0.89444],
        "8810": [0.08556, 0.58556, 0, 0, 1.14999],
        "8811": [0.08556, 0.58556, 0, 0, 1.14999],
        "8826": [0.08556, 0.58556, 0, 0, 0.89444],
        "8827": [0.08556, 0.58556, 0, 0, 0.89444],
        "8834": [0.08556, 0.58556, 0, 0, 0.89444],
        "8835": [0.08556, 0.58556, 0, 0, 0.89444],
        "8838": [0.19667, 0.69667, 0, 0, 0.89444],
        "8839": [0.19667, 0.69667, 0, 0, 0.89444],
        "8846": [0, 0.55556, 0, 0, 0.76666],
        "8849": [0.19667, 0.69667, 0, 0, 0.89444],
        "8850": [0.19667, 0.69667, 0, 0, 0.89444],
        "8851": [0, 0.55556, 0, 0, 0.76666],
        "8852": [0, 0.55556, 0, 0, 0.76666],
        "8853": [0.13333, 0.63333, 0, 0, 0.89444],
        "8854": [0.13333, 0.63333, 0, 0, 0.89444],
        "8855": [0.13333, 0.63333, 0, 0, 0.89444],
        "8856": [0.13333, 0.63333, 0, 0, 0.89444],
        "8857": [0.13333, 0.63333, 0, 0, 0.89444],
        "8866": [0, 0.69444, 0, 0, 0.70277],
        "8867": [0, 0.69444, 0, 0, 0.70277],
        "8868": [0, 0.69444, 0, 0, 0.89444],
        "8869": [0, 0.69444, 0, 0, 0.89444],
        "8900": [-0.02639, 0.47361, 0, 0, 0.575],
        "8901": [-0.02639, 0.47361, 0, 0, 0.31944],
        "8902": [-0.02778, 0.47222, 0, 0, 0.575],
        "8968": [0.25, 0.75, 0, 0, 0.51111],
        "8969": [0.25, 0.75, 0, 0, 0.51111],
        "8970": [0.25, 0.75, 0, 0, 0.51111],
        "8971": [0.25, 0.75, 0, 0, 0.51111],
        "8994": [-0.13889, 0.36111, 0, 0, 1.14999],
        "8995": [-0.13889, 0.36111, 0, 0, 1.14999],
        "9651": [0.19444, 0.69444, 0, 0, 1.02222],
        "9657": [-0.02778, 0.47222, 0, 0, 0.575],
        "9661": [0.19444, 0.69444, 0, 0, 1.02222],
        "9667": [-0.02778, 0.47222, 0, 0, 0.575],
        "9711": [0.19444, 0.69444, 0, 0, 1.14999],
        "9824": [0.12963, 0.69444, 0, 0, 0.89444],
        "9825": [0.12963, 0.69444, 0, 0, 0.89444],
        "9826": [0.12963, 0.69444, 0, 0, 0.89444],
        "9827": [0.12963, 0.69444, 0, 0, 0.89444],
        "9837": [0, 0.75, 0, 0, 0.44722],
        "9838": [0.19444, 0.69444, 0, 0, 0.44722],
        "9839": [0.19444, 0.69444, 0, 0, 0.44722],
        "10216": [0.25, 0.75, 0, 0, 0.44722],
        "10217": [0.25, 0.75, 0, 0, 0.44722],
        "10815": [0, 0.68611, 0, 0, 0.9],
        "10927": [0.19667, 0.69667, 0, 0, 0.89444],
        "10928": [0.19667, 0.69667, 0, 0, 0.89444],
        "57376": [0.19444, 0.69444, 0, 0, 0]
      },
      "Main-BoldItalic": {
        "32": [0, 0, 0, 0, 0.25],
        "33": [0, 0.69444, 0.11417, 0, 0.38611],
        "34": [0, 0.69444, 0.07939, 0, 0.62055],
        "35": [0.19444, 0.69444, 0.06833, 0, 0.94444],
        "37": [0.05556, 0.75, 0.12861, 0, 0.94444],
        "38": [0, 0.69444, 0.08528, 0, 0.88555],
        "39": [0, 0.69444, 0.12945, 0, 0.35555],
        "40": [0.25, 0.75, 0.15806, 0, 0.47333],
        "41": [0.25, 0.75, 0.03306, 0, 0.47333],
        "42": [0, 0.75, 0.14333, 0, 0.59111],
        "43": [0.10333, 0.60333, 0.03306, 0, 0.88555],
        "44": [0.19444, 0.14722, 0, 0, 0.35555],
        "45": [0, 0.44444, 0.02611, 0, 0.41444],
        "46": [0, 0.14722, 0, 0, 0.35555],
        "47": [0.25, 0.75, 0.15806, 0, 0.59111],
        "48": [0, 0.64444, 0.13167, 0, 0.59111],
        "49": [0, 0.64444, 0.13167, 0, 0.59111],
        "50": [0, 0.64444, 0.13167, 0, 0.59111],
        "51": [0, 0.64444, 0.13167, 0, 0.59111],
        "52": [0.19444, 0.64444, 0.13167, 0, 0.59111],
        "53": [0, 0.64444, 0.13167, 0, 0.59111],
        "54": [0, 0.64444, 0.13167, 0, 0.59111],
        "55": [0.19444, 0.64444, 0.13167, 0, 0.59111],
        "56": [0, 0.64444, 0.13167, 0, 0.59111],
        "57": [0, 0.64444, 0.13167, 0, 0.59111],
        "58": [0, 0.44444, 0.06695, 0, 0.35555],
        "59": [0.19444, 0.44444, 0.06695, 0, 0.35555],
        "61": [-0.10889, 0.39111, 0.06833, 0, 0.88555],
        "63": [0, 0.69444, 0.11472, 0, 0.59111],
        "64": [0, 0.69444, 0.09208, 0, 0.88555],
        "65": [0, 0.68611, 0, 0, 0.86555],
        "66": [0, 0.68611, 0.0992, 0, 0.81666],
        "67": [0, 0.68611, 0.14208, 0, 0.82666],
        "68": [0, 0.68611, 0.09062, 0, 0.87555],
        "69": [0, 0.68611, 0.11431, 0, 0.75666],
        "70": [0, 0.68611, 0.12903, 0, 0.72722],
        "71": [0, 0.68611, 0.07347, 0, 0.89527],
        "72": [0, 0.68611, 0.17208, 0, 0.8961],
        "73": [0, 0.68611, 0.15681, 0, 0.47166],
        "74": [0, 0.68611, 0.145, 0, 0.61055],
        "75": [0, 0.68611, 0.14208, 0, 0.89499],
        "76": [0, 0.68611, 0, 0, 0.69777],
        "77": [0, 0.68611, 0.17208, 0, 1.07277],
        "78": [0, 0.68611, 0.17208, 0, 0.8961],
        "79": [0, 0.68611, 0.09062, 0, 0.85499],
        "80": [0, 0.68611, 0.0992, 0, 0.78721],
        "81": [0.19444, 0.68611, 0.09062, 0, 0.85499],
        "82": [0, 0.68611, 0.02559, 0, 0.85944],
        "83": [0, 0.68611, 0.11264, 0, 0.64999],
        "84": [0, 0.68611, 0.12903, 0, 0.7961],
        "85": [0, 0.68611, 0.17208, 0, 0.88083],
        "86": [0, 0.68611, 0.18625, 0, 0.86555],
        "87": [0, 0.68611, 0.18625, 0, 1.15999],
        "88": [0, 0.68611, 0.15681, 0, 0.86555],
        "89": [0, 0.68611, 0.19803, 0, 0.86555],
        "90": [0, 0.68611, 0.14208, 0, 0.70888],
        "91": [0.25, 0.75, 0.1875, 0, 0.35611],
        "93": [0.25, 0.75, 0.09972, 0, 0.35611],
        "94": [0, 0.69444, 0.06709, 0, 0.59111],
        "95": [0.31, 0.13444, 0.09811, 0, 0.59111],
        "97": [0, 0.44444, 0.09426, 0, 0.59111],
        "98": [0, 0.69444, 0.07861, 0, 0.53222],
        "99": [0, 0.44444, 0.05222, 0, 0.53222],
        "100": [0, 0.69444, 0.10861, 0, 0.59111],
        "101": [0, 0.44444, 0.085, 0, 0.53222],
        "102": [0.19444, 0.69444, 0.21778, 0, 0.4],
        "103": [0.19444, 0.44444, 0.105, 0, 0.53222],
        "104": [0, 0.69444, 0.09426, 0, 0.59111],
        "105": [0, 0.69326, 0.11387, 0, 0.35555],
        "106": [0.19444, 0.69326, 0.1672, 0, 0.35555],
        "107": [0, 0.69444, 0.11111, 0, 0.53222],
        "108": [0, 0.69444, 0.10861, 0, 0.29666],
        "109": [0, 0.44444, 0.09426, 0, 0.94444],
        "110": [0, 0.44444, 0.09426, 0, 0.64999],
        "111": [0, 0.44444, 0.07861, 0, 0.59111],
        "112": [0.19444, 0.44444, 0.07861, 0, 0.59111],
        "113": [0.19444, 0.44444, 0.105, 0, 0.53222],
        "114": [0, 0.44444, 0.11111, 0, 0.50167],
        "115": [0, 0.44444, 0.08167, 0, 0.48694],
        "116": [0, 0.63492, 0.09639, 0, 0.385],
        "117": [0, 0.44444, 0.09426, 0, 0.62055],
        "118": [0, 0.44444, 0.11111, 0, 0.53222],
        "119": [0, 0.44444, 0.11111, 0, 0.76777],
        "120": [0, 0.44444, 0.12583, 0, 0.56055],
        "121": [0.19444, 0.44444, 0.105, 0, 0.56166],
        "122": [0, 0.44444, 0.13889, 0, 0.49055],
        "126": [0.35, 0.34444, 0.11472, 0, 0.59111],
        "160": [0, 0, 0, 0, 0.25],
        "168": [0, 0.69444, 0.11473, 0, 0.59111],
        "176": [0, 0.69444, 0, 0, 0.94888],
        "184": [0.17014, 0, 0, 0, 0.53222],
        "198": [0, 0.68611, 0.11431, 0, 1.02277],
        "216": [0.04861, 0.73472, 0.09062, 0, 0.88555],
        "223": [0.19444, 0.69444, 0.09736, 0, 0.665],
        "230": [0, 0.44444, 0.085, 0, 0.82666],
        "248": [0.09722, 0.54167, 0.09458, 0, 0.59111],
        "305": [0, 0.44444, 0.09426, 0, 0.35555],
        "338": [0, 0.68611, 0.11431, 0, 1.14054],
        "339": [0, 0.44444, 0.085, 0, 0.82666],
        "567": [0.19444, 0.44444, 0.04611, 0, 0.385],
        "710": [0, 0.69444, 0.06709, 0, 0.59111],
        "711": [0, 0.63194, 0.08271, 0, 0.59111],
        "713": [0, 0.59444, 0.10444, 0, 0.59111],
        "714": [0, 0.69444, 0.08528, 0, 0.59111],
        "715": [0, 0.69444, 0, 0, 0.59111],
        "728": [0, 0.69444, 0.10333, 0, 0.59111],
        "729": [0, 0.69444, 0.12945, 0, 0.35555],
        "730": [0, 0.69444, 0, 0, 0.94888],
        "732": [0, 0.69444, 0.11472, 0, 0.59111],
        "733": [0, 0.69444, 0.11472, 0, 0.59111],
        "915": [0, 0.68611, 0.12903, 0, 0.69777],
        "916": [0, 0.68611, 0, 0, 0.94444],
        "920": [0, 0.68611, 0.09062, 0, 0.88555],
        "923": [0, 0.68611, 0, 0, 0.80666],
        "926": [0, 0.68611, 0.15092, 0, 0.76777],
        "928": [0, 0.68611, 0.17208, 0, 0.8961],
        "931": [0, 0.68611, 0.11431, 0, 0.82666],
        "933": [0, 0.68611, 0.10778, 0, 0.88555],
        "934": [0, 0.68611, 0.05632, 0, 0.82666],
        "936": [0, 0.68611, 0.10778, 0, 0.88555],
        "937": [0, 0.68611, 0.0992, 0, 0.82666],
        "8211": [0, 0.44444, 0.09811, 0, 0.59111],
        "8212": [0, 0.44444, 0.09811, 0, 1.18221],
        "8216": [0, 0.69444, 0.12945, 0, 0.35555],
        "8217": [0, 0.69444, 0.12945, 0, 0.35555],
        "8220": [0, 0.69444, 0.16772, 0, 0.62055],
        "8221": [0, 0.69444, 0.07939, 0, 0.62055]
      },
      "Main-Italic": {
        "32": [0, 0, 0, 0, 0.25],
        "33": [0, 0.69444, 0.12417, 0, 0.30667],
        "34": [0, 0.69444, 0.06961, 0, 0.51444],
        "35": [0.19444, 0.69444, 0.06616, 0, 0.81777],
        "37": [0.05556, 0.75, 0.13639, 0, 0.81777],
        "38": [0, 0.69444, 0.09694, 0, 0.76666],
        "39": [0, 0.69444, 0.12417, 0, 0.30667],
        "40": [0.25, 0.75, 0.16194, 0, 0.40889],
        "41": [0.25, 0.75, 0.03694, 0, 0.40889],
        "42": [0, 0.75, 0.14917, 0, 0.51111],
        "43": [0.05667, 0.56167, 0.03694, 0, 0.76666],
        "44": [0.19444, 0.10556, 0, 0, 0.30667],
        "45": [0, 0.43056, 0.02826, 0, 0.35778],
        "46": [0, 0.10556, 0, 0, 0.30667],
        "47": [0.25, 0.75, 0.16194, 0, 0.51111],
        "48": [0, 0.64444, 0.13556, 0, 0.51111],
        "49": [0, 0.64444, 0.13556, 0, 0.51111],
        "50": [0, 0.64444, 0.13556, 0, 0.51111],
        "51": [0, 0.64444, 0.13556, 0, 0.51111],
        "52": [0.19444, 0.64444, 0.13556, 0, 0.51111],
        "53": [0, 0.64444, 0.13556, 0, 0.51111],
        "54": [0, 0.64444, 0.13556, 0, 0.51111],
        "55": [0.19444, 0.64444, 0.13556, 0, 0.51111],
        "56": [0, 0.64444, 0.13556, 0, 0.51111],
        "57": [0, 0.64444, 0.13556, 0, 0.51111],
        "58": [0, 0.43056, 0.0582, 0, 0.30667],
        "59": [0.19444, 0.43056, 0.0582, 0, 0.30667],
        "61": [-0.13313, 0.36687, 0.06616, 0, 0.76666],
        "63": [0, 0.69444, 0.1225, 0, 0.51111],
        "64": [0, 0.69444, 0.09597, 0, 0.76666],
        "65": [0, 0.68333, 0, 0, 0.74333],
        "66": [0, 0.68333, 0.10257, 0, 0.70389],
        "67": [0, 0.68333, 0.14528, 0, 0.71555],
        "68": [0, 0.68333, 0.09403, 0, 0.755],
        "69": [0, 0.68333, 0.12028, 0, 0.67833],
        "70": [0, 0.68333, 0.13305, 0, 0.65277],
        "71": [0, 0.68333, 0.08722, 0, 0.77361],
        "72": [0, 0.68333, 0.16389, 0, 0.74333],
        "73": [0, 0.68333, 0.15806, 0, 0.38555],
        "74": [0, 0.68333, 0.14028, 0, 0.525],
        "75": [0, 0.68333, 0.14528, 0, 0.76888],
        "76": [0, 0.68333, 0, 0, 0.62722],
        "77": [0, 0.68333, 0.16389, 0, 0.89666],
        "78": [0, 0.68333, 0.16389, 0, 0.74333],
        "79": [0, 0.68333, 0.09403, 0, 0.76666],
        "80": [0, 0.68333, 0.10257, 0, 0.67833],
        "81": [0.19444, 0.68333, 0.09403, 0, 0.76666],
        "82": [0, 0.68333, 0.03868, 0, 0.72944],
        "83": [0, 0.68333, 0.11972, 0, 0.56222],
        "84": [0, 0.68333, 0.13305, 0, 0.71555],
        "85": [0, 0.68333, 0.16389, 0, 0.74333],
        "86": [0, 0.68333, 0.18361, 0, 0.74333],
        "87": [0, 0.68333, 0.18361, 0, 0.99888],
        "88": [0, 0.68333, 0.15806, 0, 0.74333],
        "89": [0, 0.68333, 0.19383, 0, 0.74333],
        "90": [0, 0.68333, 0.14528, 0, 0.61333],
        "91": [0.25, 0.75, 0.1875, 0, 0.30667],
        "93": [0.25, 0.75, 0.10528, 0, 0.30667],
        "94": [0, 0.69444, 0.06646, 0, 0.51111],
        "95": [0.31, 0.12056, 0.09208, 0, 0.51111],
        "97": [0, 0.43056, 0.07671, 0, 0.51111],
        "98": [0, 0.69444, 0.06312, 0, 0.46],
        "99": [0, 0.43056, 0.05653, 0, 0.46],
        "100": [0, 0.69444, 0.10333, 0, 0.51111],
        "101": [0, 0.43056, 0.07514, 0, 0.46],
        "102": [0.19444, 0.69444, 0.21194, 0, 0.30667],
        "103": [0.19444, 0.43056, 0.08847, 0, 0.46],
        "104": [0, 0.69444, 0.07671, 0, 0.51111],
        "105": [0, 0.65536, 0.1019, 0, 0.30667],
        "106": [0.19444, 0.65536, 0.14467, 0, 0.30667],
        "107": [0, 0.69444, 0.10764, 0, 0.46],
        "108": [0, 0.69444, 0.10333, 0, 0.25555],
        "109": [0, 0.43056, 0.07671, 0, 0.81777],
        "110": [0, 0.43056, 0.07671, 0, 0.56222],
        "111": [0, 0.43056, 0.06312, 0, 0.51111],
        "112": [0.19444, 0.43056, 0.06312, 0, 0.51111],
        "113": [0.19444, 0.43056, 0.08847, 0, 0.46],
        "114": [0, 0.43056, 0.10764, 0, 0.42166],
        "115": [0, 0.43056, 0.08208, 0, 0.40889],
        "116": [0, 0.61508, 0.09486, 0, 0.33222],
        "117": [0, 0.43056, 0.07671, 0, 0.53666],
        "118": [0, 0.43056, 0.10764, 0, 0.46],
        "119": [0, 0.43056, 0.10764, 0, 0.66444],
        "120": [0, 0.43056, 0.12042, 0, 0.46389],
        "121": [0.19444, 0.43056, 0.08847, 0, 0.48555],
        "122": [0, 0.43056, 0.12292, 0, 0.40889],
        "126": [0.35, 0.31786, 0.11585, 0, 0.51111],
        "160": [0, 0, 0, 0, 0.25],
        "168": [0, 0.66786, 0.10474, 0, 0.51111],
        "176": [0, 0.69444, 0, 0, 0.83129],
        "184": [0.17014, 0, 0, 0, 0.46],
        "198": [0, 0.68333, 0.12028, 0, 0.88277],
        "216": [0.04861, 0.73194, 0.09403, 0, 0.76666],
        "223": [0.19444, 0.69444, 0.10514, 0, 0.53666],
        "230": [0, 0.43056, 0.07514, 0, 0.71555],
        "248": [0.09722, 0.52778, 0.09194, 0, 0.51111],
        "338": [0, 0.68333, 0.12028, 0, 0.98499],
        "339": [0, 0.43056, 0.07514, 0, 0.71555],
        "710": [0, 0.69444, 0.06646, 0, 0.51111],
        "711": [0, 0.62847, 0.08295, 0, 0.51111],
        "713": [0, 0.56167, 0.10333, 0, 0.51111],
        "714": [0, 0.69444, 0.09694, 0, 0.51111],
        "715": [0, 0.69444, 0, 0, 0.51111],
        "728": [0, 0.69444, 0.10806, 0, 0.51111],
        "729": [0, 0.66786, 0.11752, 0, 0.30667],
        "730": [0, 0.69444, 0, 0, 0.83129],
        "732": [0, 0.66786, 0.11585, 0, 0.51111],
        "733": [0, 0.69444, 0.1225, 0, 0.51111],
        "915": [0, 0.68333, 0.13305, 0, 0.62722],
        "916": [0, 0.68333, 0, 0, 0.81777],
        "920": [0, 0.68333, 0.09403, 0, 0.76666],
        "923": [0, 0.68333, 0, 0, 0.69222],
        "926": [0, 0.68333, 0.15294, 0, 0.66444],
        "928": [0, 0.68333, 0.16389, 0, 0.74333],
        "931": [0, 0.68333, 0.12028, 0, 0.71555],
        "933": [0, 0.68333, 0.11111, 0, 0.76666],
        "934": [0, 0.68333, 0.05986, 0, 0.71555],
        "936": [0, 0.68333, 0.11111, 0, 0.76666],
        "937": [0, 0.68333, 0.10257, 0, 0.71555],
        "8211": [0, 0.43056, 0.09208, 0, 0.51111],
        "8212": [0, 0.43056, 0.09208, 0, 1.02222],
        "8216": [0, 0.69444, 0.12417, 0, 0.30667],
        "8217": [0, 0.69444, 0.12417, 0, 0.30667],
        "8220": [0, 0.69444, 0.1685, 0, 0.51444],
        "8221": [0, 0.69444, 0.06961, 0, 0.51444],
        "8463": [0, 0.68889, 0, 0, 0.54028]
      },
      "Main-Regular": {
        "32": [0, 0, 0, 0, 0.25],
        "33": [0, 0.69444, 0, 0, 0.27778],
        "34": [0, 0.69444, 0, 0, 0.5],
        "35": [0.19444, 0.69444, 0, 0, 0.83334],
        "36": [0.05556, 0.75, 0, 0, 0.5],
        "37": [0.05556, 0.75, 0, 0, 0.83334],
        "38": [0, 0.69444, 0, 0, 0.77778],
        "39": [0, 0.69444, 0, 0, 0.27778],
        "40": [0.25, 0.75, 0, 0, 0.38889],
        "41": [0.25, 0.75, 0, 0, 0.38889],
        "42": [0, 0.75, 0, 0, 0.5],
        "43": [0.08333, 0.58333, 0, 0, 0.77778],
        "44": [0.19444, 0.10556, 0, 0, 0.27778],
        "45": [0, 0.43056, 0, 0, 0.33333],
        "46": [0, 0.10556, 0, 0, 0.27778],
        "47": [0.25, 0.75, 0, 0, 0.5],
        "48": [0, 0.64444, 0, 0, 0.5],
        "49": [0, 0.64444, 0, 0, 0.5],
        "50": [0, 0.64444, 0, 0, 0.5],
        "51": [0, 0.64444, 0, 0, 0.5],
        "52": [0, 0.64444, 0, 0, 0.5],
        "53": [0, 0.64444, 0, 0, 0.5],
        "54": [0, 0.64444, 0, 0, 0.5],
        "55": [0, 0.64444, 0, 0, 0.5],
        "56": [0, 0.64444, 0, 0, 0.5],
        "57": [0, 0.64444, 0, 0, 0.5],
        "58": [0, 0.43056, 0, 0, 0.27778],
        "59": [0.19444, 0.43056, 0, 0, 0.27778],
        "60": [0.0391, 0.5391, 0, 0, 0.77778],
        "61": [-0.13313, 0.36687, 0, 0, 0.77778],
        "62": [0.0391, 0.5391, 0, 0, 0.77778],
        "63": [0, 0.69444, 0, 0, 0.47222],
        "64": [0, 0.69444, 0, 0, 0.77778],
        "65": [0, 0.68333, 0, 0, 0.75],
        "66": [0, 0.68333, 0, 0, 0.70834],
        "67": [0, 0.68333, 0, 0, 0.72222],
        "68": [0, 0.68333, 0, 0, 0.76389],
        "69": [0, 0.68333, 0, 0, 0.68056],
        "70": [0, 0.68333, 0, 0, 0.65278],
        "71": [0, 0.68333, 0, 0, 0.78472],
        "72": [0, 0.68333, 0, 0, 0.75],
        "73": [0, 0.68333, 0, 0, 0.36111],
        "74": [0, 0.68333, 0, 0, 0.51389],
        "75": [0, 0.68333, 0, 0, 0.77778],
        "76": [0, 0.68333, 0, 0, 0.625],
        "77": [0, 0.68333, 0, 0, 0.91667],
        "78": [0, 0.68333, 0, 0, 0.75],
        "79": [0, 0.68333, 0, 0, 0.77778],
        "80": [0, 0.68333, 0, 0, 0.68056],
        "81": [0.19444, 0.68333, 0, 0, 0.77778],
        "82": [0, 0.68333, 0, 0, 0.73611],
        "83": [0, 0.68333, 0, 0, 0.55556],
        "84": [0, 0.68333, 0, 0, 0.72222],
        "85": [0, 0.68333, 0, 0, 0.75],
        "86": [0, 0.68333, 0.01389, 0, 0.75],
        "87": [0, 0.68333, 0.01389, 0, 1.02778],
        "88": [0, 0.68333, 0, 0, 0.75],
        "89": [0, 0.68333, 0.025, 0, 0.75],
        "90": [0, 0.68333, 0, 0, 0.61111],
        "91": [0.25, 0.75, 0, 0, 0.27778],
        "92": [0.25, 0.75, 0, 0, 0.5],
        "93": [0.25, 0.75, 0, 0, 0.27778],
        "94": [0, 0.69444, 0, 0, 0.5],
        "95": [0.31, 0.12056, 0.02778, 0, 0.5],
        "97": [0, 0.43056, 0, 0, 0.5],
        "98": [0, 0.69444, 0, 0, 0.55556],
        "99": [0, 0.43056, 0, 0, 0.44445],
        "100": [0, 0.69444, 0, 0, 0.55556],
        "101": [0, 0.43056, 0, 0, 0.44445],
        "102": [0, 0.69444, 0.07778, 0, 0.30556],
        "103": [0.19444, 0.43056, 0.01389, 0, 0.5],
        "104": [0, 0.69444, 0, 0, 0.55556],
        "105": [0, 0.66786, 0, 0, 0.27778],
        "106": [0.19444, 0.66786, 0, 0, 0.30556],
        "107": [0, 0.69444, 0, 0, 0.52778],
        "108": [0, 0.69444, 0, 0, 0.27778],
        "109": [0, 0.43056, 0, 0, 0.83334],
        "110": [0, 0.43056, 0, 0, 0.55556],
        "111": [0, 0.43056, 0, 0, 0.5],
        "112": [0.19444, 0.43056, 0, 0, 0.55556],
        "113": [0.19444, 0.43056, 0, 0, 0.52778],
        "114": [0, 0.43056, 0, 0, 0.39167],
        "115": [0, 0.43056, 0, 0, 0.39445],
        "116": [0, 0.61508, 0, 0, 0.38889],
        "117": [0, 0.43056, 0, 0, 0.55556],
        "118": [0, 0.43056, 0.01389, 0, 0.52778],
        "119": [0, 0.43056, 0.01389, 0, 0.72222],
        "120": [0, 0.43056, 0, 0, 0.52778],
        "121": [0.19444, 0.43056, 0.01389, 0, 0.52778],
        "122": [0, 0.43056, 0, 0, 0.44445],
        "123": [0.25, 0.75, 0, 0, 0.5],
        "124": [0.25, 0.75, 0, 0, 0.27778],
        "125": [0.25, 0.75, 0, 0, 0.5],
        "126": [0.35, 0.31786, 0, 0, 0.5],
        "160": [0, 0, 0, 0, 0.25],
        "163": [0, 0.69444, 0, 0, 0.76909],
        "167": [0.19444, 0.69444, 0, 0, 0.44445],
        "168": [0, 0.66786, 0, 0, 0.5],
        "172": [0, 0.43056, 0, 0, 0.66667],
        "176": [0, 0.69444, 0, 0, 0.75],
        "177": [0.08333, 0.58333, 0, 0, 0.77778],
        "182": [0.19444, 0.69444, 0, 0, 0.61111],
        "184": [0.17014, 0, 0, 0, 0.44445],
        "198": [0, 0.68333, 0, 0, 0.90278],
        "215": [0.08333, 0.58333, 0, 0, 0.77778],
        "216": [0.04861, 0.73194, 0, 0, 0.77778],
        "223": [0, 0.69444, 0, 0, 0.5],
        "230": [0, 0.43056, 0, 0, 0.72222],
        "247": [0.08333, 0.58333, 0, 0, 0.77778],
        "248": [0.09722, 0.52778, 0, 0, 0.5],
        "305": [0, 0.43056, 0, 0, 0.27778],
        "338": [0, 0.68333, 0, 0, 1.01389],
        "339": [0, 0.43056, 0, 0, 0.77778],
        "567": [0.19444, 0.43056, 0, 0, 0.30556],
        "710": [0, 0.69444, 0, 0, 0.5],
        "711": [0, 0.62847, 0, 0, 0.5],
        "713": [0, 0.56778, 0, 0, 0.5],
        "714": [0, 0.69444, 0, 0, 0.5],
        "715": [0, 0.69444, 0, 0, 0.5],
        "728": [0, 0.69444, 0, 0, 0.5],
        "729": [0, 0.66786, 0, 0, 0.27778],
        "730": [0, 0.69444, 0, 0, 0.75],
        "732": [0, 0.66786, 0, 0, 0.5],
        "733": [0, 0.69444, 0, 0, 0.5],
        "915": [0, 0.68333, 0, 0, 0.625],
        "916": [0, 0.68333, 0, 0, 0.83334],
        "920": [0, 0.68333, 0, 0, 0.77778],
        "923": [0, 0.68333, 0, 0, 0.69445],
        "926": [0, 0.68333, 0, 0, 0.66667],
        "928": [0, 0.68333, 0, 0, 0.75],
        "931": [0, 0.68333, 0, 0, 0.72222],
        "933": [0, 0.68333, 0, 0, 0.77778],
        "934": [0, 0.68333, 0, 0, 0.72222],
        "936": [0, 0.68333, 0, 0, 0.77778],
        "937": [0, 0.68333, 0, 0, 0.72222],
        "8211": [0, 0.43056, 0.02778, 0, 0.5],
        "8212": [0, 0.43056, 0.02778, 0, 1],
        "8216": [0, 0.69444, 0, 0, 0.27778],
        "8217": [0, 0.69444, 0, 0, 0.27778],
        "8220": [0, 0.69444, 0, 0, 0.5],
        "8221": [0, 0.69444, 0, 0, 0.5],
        "8224": [0.19444, 0.69444, 0, 0, 0.44445],
        "8225": [0.19444, 0.69444, 0, 0, 0.44445],
        "8230": [0, 0.123, 0, 0, 1.172],
        "8242": [0, 0.55556, 0, 0, 0.275],
        "8407": [0, 0.71444, 0.15382, 0, 0.5],
        "8463": [0, 0.68889, 0, 0, 0.54028],
        "8465": [0, 0.69444, 0, 0, 0.72222],
        "8467": [0, 0.69444, 0, 0.11111, 0.41667],
        "8472": [0.19444, 0.43056, 0, 0.11111, 0.63646],
        "8476": [0, 0.69444, 0, 0, 0.72222],
        "8501": [0, 0.69444, 0, 0, 0.61111],
        "8592": [-0.13313, 0.36687, 0, 0, 1],
        "8593": [0.19444, 0.69444, 0, 0, 0.5],
        "8594": [-0.13313, 0.36687, 0, 0, 1],
        "8595": [0.19444, 0.69444, 0, 0, 0.5],
        "8596": [-0.13313, 0.36687, 0, 0, 1],
        "8597": [0.25, 0.75, 0, 0, 0.5],
        "8598": [0.19444, 0.69444, 0, 0, 1],
        "8599": [0.19444, 0.69444, 0, 0, 1],
        "8600": [0.19444, 0.69444, 0, 0, 1],
        "8601": [0.19444, 0.69444, 0, 0, 1],
        "8614": [0.011, 0.511, 0, 0, 1],
        "8617": [0.011, 0.511, 0, 0, 1.126],
        "8618": [0.011, 0.511, 0, 0, 1.126],
        "8636": [-0.13313, 0.36687, 0, 0, 1],
        "8637": [-0.13313, 0.36687, 0, 0, 1],
        "8640": [-0.13313, 0.36687, 0, 0, 1],
        "8641": [-0.13313, 0.36687, 0, 0, 1],
        "8652": [0.011, 0.671, 0, 0, 1],
        "8656": [-0.13313, 0.36687, 0, 0, 1],
        "8657": [0.19444, 0.69444, 0, 0, 0.61111],
        "8658": [-0.13313, 0.36687, 0, 0, 1],
        "8659": [0.19444, 0.69444, 0, 0, 0.61111],
        "8660": [-0.13313, 0.36687, 0, 0, 1],
        "8661": [0.25, 0.75, 0, 0, 0.61111],
        "8704": [0, 0.69444, 0, 0, 0.55556],
        "8706": [0, 0.69444, 0.05556, 0.08334, 0.5309],
        "8707": [0, 0.69444, 0, 0, 0.55556],
        "8709": [0.05556, 0.75, 0, 0, 0.5],
        "8711": [0, 0.68333, 0, 0, 0.83334],
        "8712": [0.0391, 0.5391, 0, 0, 0.66667],
        "8715": [0.0391, 0.5391, 0, 0, 0.66667],
        "8722": [0.08333, 0.58333, 0, 0, 0.77778],
        "8723": [0.08333, 0.58333, 0, 0, 0.77778],
        "8725": [0.25, 0.75, 0, 0, 0.5],
        "8726": [0.25, 0.75, 0, 0, 0.5],
        "8727": [-0.03472, 0.46528, 0, 0, 0.5],
        "8728": [-0.05555, 0.44445, 0, 0, 0.5],
        "8729": [-0.05555, 0.44445, 0, 0, 0.5],
        "8730": [0.2, 0.8, 0, 0, 0.83334],
        "8733": [0, 0.43056, 0, 0, 0.77778],
        "8734": [0, 0.43056, 0, 0, 1],
        "8736": [0, 0.69224, 0, 0, 0.72222],
        "8739": [0.25, 0.75, 0, 0, 0.27778],
        "8741": [0.25, 0.75, 0, 0, 0.5],
        "8743": [0, 0.55556, 0, 0, 0.66667],
        "8744": [0, 0.55556, 0, 0, 0.66667],
        "8745": [0, 0.55556, 0, 0, 0.66667],
        "8746": [0, 0.55556, 0, 0, 0.66667],
        "8747": [0.19444, 0.69444, 0.11111, 0, 0.41667],
        "8764": [-0.13313, 0.36687, 0, 0, 0.77778],
        "8768": [0.19444, 0.69444, 0, 0, 0.27778],
        "8771": [-0.03625, 0.46375, 0, 0, 0.77778],
        "8773": [-0.022, 0.589, 0, 0, 0.778],
        "8776": [-0.01688, 0.48312, 0, 0, 0.77778],
        "8781": [-0.03625, 0.46375, 0, 0, 0.77778],
        "8784": [-0.133, 0.673, 0, 0, 0.778],
        "8801": [-0.03625, 0.46375, 0, 0, 0.77778],
        "8804": [0.13597, 0.63597, 0, 0, 0.77778],
        "8805": [0.13597, 0.63597, 0, 0, 0.77778],
        "8810": [0.0391, 0.5391, 0, 0, 1],
        "8811": [0.0391, 0.5391, 0, 0, 1],
        "8826": [0.0391, 0.5391, 0, 0, 0.77778],
        "8827": [0.0391, 0.5391, 0, 0, 0.77778],
        "8834": [0.0391, 0.5391, 0, 0, 0.77778],
        "8835": [0.0391, 0.5391, 0, 0, 0.77778],
        "8838": [0.13597, 0.63597, 0, 0, 0.77778],
        "8839": [0.13597, 0.63597, 0, 0, 0.77778],
        "8846": [0, 0.55556, 0, 0, 0.66667],
        "8849": [0.13597, 0.63597, 0, 0, 0.77778],
        "8850": [0.13597, 0.63597, 0, 0, 0.77778],
        "8851": [0, 0.55556, 0, 0, 0.66667],
        "8852": [0, 0.55556, 0, 0, 0.66667],
        "8853": [0.08333, 0.58333, 0, 0, 0.77778],
        "8854": [0.08333, 0.58333, 0, 0, 0.77778],
        "8855": [0.08333, 0.58333, 0, 0, 0.77778],
        "8856": [0.08333, 0.58333, 0, 0, 0.77778],
        "8857": [0.08333, 0.58333, 0, 0, 0.77778],
        "8866": [0, 0.69444, 0, 0, 0.61111],
        "8867": [0, 0.69444, 0, 0, 0.61111],
        "8868": [0, 0.69444, 0, 0, 0.77778],
        "8869": [0, 0.69444, 0, 0, 0.77778],
        "8872": [0.249, 0.75, 0, 0, 0.867],
        "8900": [-0.05555, 0.44445, 0, 0, 0.5],
        "8901": [-0.05555, 0.44445, 0, 0, 0.27778],
        "8902": [-0.03472, 0.46528, 0, 0, 0.5],
        "8904": [5e-3, 0.505, 0, 0, 0.9],
        "8942": [0.03, 0.903, 0, 0, 0.278],
        "8943": [-0.19, 0.313, 0, 0, 1.172],
        "8945": [-0.1, 0.823, 0, 0, 1.282],
        "8968": [0.25, 0.75, 0, 0, 0.44445],
        "8969": [0.25, 0.75, 0, 0, 0.44445],
        "8970": [0.25, 0.75, 0, 0, 0.44445],
        "8971": [0.25, 0.75, 0, 0, 0.44445],
        "8994": [-0.14236, 0.35764, 0, 0, 1],
        "8995": [-0.14236, 0.35764, 0, 0, 1],
        "9136": [0.244, 0.744, 0, 0, 0.412],
        "9137": [0.244, 0.745, 0, 0, 0.412],
        "9651": [0.19444, 0.69444, 0, 0, 0.88889],
        "9657": [-0.03472, 0.46528, 0, 0, 0.5],
        "9661": [0.19444, 0.69444, 0, 0, 0.88889],
        "9667": [-0.03472, 0.46528, 0, 0, 0.5],
        "9711": [0.19444, 0.69444, 0, 0, 1],
        "9824": [0.12963, 0.69444, 0, 0, 0.77778],
        "9825": [0.12963, 0.69444, 0, 0, 0.77778],
        "9826": [0.12963, 0.69444, 0, 0, 0.77778],
        "9827": [0.12963, 0.69444, 0, 0, 0.77778],
        "9837": [0, 0.75, 0, 0, 0.38889],
        "9838": [0.19444, 0.69444, 0, 0, 0.38889],
        "9839": [0.19444, 0.69444, 0, 0, 0.38889],
        "10216": [0.25, 0.75, 0, 0, 0.38889],
        "10217": [0.25, 0.75, 0, 0, 0.38889],
        "10222": [0.244, 0.744, 0, 0, 0.412],
        "10223": [0.244, 0.745, 0, 0, 0.412],
        "10229": [0.011, 0.511, 0, 0, 1.609],
        "10230": [0.011, 0.511, 0, 0, 1.638],
        "10231": [0.011, 0.511, 0, 0, 1.859],
        "10232": [0.024, 0.525, 0, 0, 1.609],
        "10233": [0.024, 0.525, 0, 0, 1.638],
        "10234": [0.024, 0.525, 0, 0, 1.858],
        "10236": [0.011, 0.511, 0, 0, 1.638],
        "10815": [0, 0.68333, 0, 0, 0.75],
        "10927": [0.13597, 0.63597, 0, 0, 0.77778],
        "10928": [0.13597, 0.63597, 0, 0, 0.77778],
        "57376": [0.19444, 0.69444, 0, 0, 0]
      },
      "Math-BoldItalic": {
        "32": [0, 0, 0, 0, 0.25],
        "48": [0, 0.44444, 0, 0, 0.575],
        "49": [0, 0.44444, 0, 0, 0.575],
        "50": [0, 0.44444, 0, 0, 0.575],
        "51": [0.19444, 0.44444, 0, 0, 0.575],
        "52": [0.19444, 0.44444, 0, 0, 0.575],
        "53": [0.19444, 0.44444, 0, 0, 0.575],
        "54": [0, 0.64444, 0, 0, 0.575],
        "55": [0.19444, 0.44444, 0, 0, 0.575],
        "56": [0, 0.64444, 0, 0, 0.575],
        "57": [0.19444, 0.44444, 0, 0, 0.575],
        "65": [0, 0.68611, 0, 0, 0.86944],
        "66": [0, 0.68611, 0.04835, 0, 0.8664],
        "67": [0, 0.68611, 0.06979, 0, 0.81694],
        "68": [0, 0.68611, 0.03194, 0, 0.93812],
        "69": [0, 0.68611, 0.05451, 0, 0.81007],
        "70": [0, 0.68611, 0.15972, 0, 0.68889],
        "71": [0, 0.68611, 0, 0, 0.88673],
        "72": [0, 0.68611, 0.08229, 0, 0.98229],
        "73": [0, 0.68611, 0.07778, 0, 0.51111],
        "74": [0, 0.68611, 0.10069, 0, 0.63125],
        "75": [0, 0.68611, 0.06979, 0, 0.97118],
        "76": [0, 0.68611, 0, 0, 0.75555],
        "77": [0, 0.68611, 0.11424, 0, 1.14201],
        "78": [0, 0.68611, 0.11424, 0, 0.95034],
        "79": [0, 0.68611, 0.03194, 0, 0.83666],
        "80": [0, 0.68611, 0.15972, 0, 0.72309],
        "81": [0.19444, 0.68611, 0, 0, 0.86861],
        "82": [0, 0.68611, 421e-5, 0, 0.87235],
        "83": [0, 0.68611, 0.05382, 0, 0.69271],
        "84": [0, 0.68611, 0.15972, 0, 0.63663],
        "85": [0, 0.68611, 0.11424, 0, 0.80027],
        "86": [0, 0.68611, 0.25555, 0, 0.67778],
        "87": [0, 0.68611, 0.15972, 0, 1.09305],
        "88": [0, 0.68611, 0.07778, 0, 0.94722],
        "89": [0, 0.68611, 0.25555, 0, 0.67458],
        "90": [0, 0.68611, 0.06979, 0, 0.77257],
        "97": [0, 0.44444, 0, 0, 0.63287],
        "98": [0, 0.69444, 0, 0, 0.52083],
        "99": [0, 0.44444, 0, 0, 0.51342],
        "100": [0, 0.69444, 0, 0, 0.60972],
        "101": [0, 0.44444, 0, 0, 0.55361],
        "102": [0.19444, 0.69444, 0.11042, 0, 0.56806],
        "103": [0.19444, 0.44444, 0.03704, 0, 0.5449],
        "104": [0, 0.69444, 0, 0, 0.66759],
        "105": [0, 0.69326, 0, 0, 0.4048],
        "106": [0.19444, 0.69326, 0.0622, 0, 0.47083],
        "107": [0, 0.69444, 0.01852, 0, 0.6037],
        "108": [0, 0.69444, 88e-4, 0, 0.34815],
        "109": [0, 0.44444, 0, 0, 1.0324],
        "110": [0, 0.44444, 0, 0, 0.71296],
        "111": [0, 0.44444, 0, 0, 0.58472],
        "112": [0.19444, 0.44444, 0, 0, 0.60092],
        "113": [0.19444, 0.44444, 0.03704, 0, 0.54213],
        "114": [0, 0.44444, 0.03194, 0, 0.5287],
        "115": [0, 0.44444, 0, 0, 0.53125],
        "116": [0, 0.63492, 0, 0, 0.41528],
        "117": [0, 0.44444, 0, 0, 0.68102],
        "118": [0, 0.44444, 0.03704, 0, 0.56666],
        "119": [0, 0.44444, 0.02778, 0, 0.83148],
        "120": [0, 0.44444, 0, 0, 0.65903],
        "121": [0.19444, 0.44444, 0.03704, 0, 0.59028],
        "122": [0, 0.44444, 0.04213, 0, 0.55509],
        "160": [0, 0, 0, 0, 0.25],
        "915": [0, 0.68611, 0.15972, 0, 0.65694],
        "916": [0, 0.68611, 0, 0, 0.95833],
        "920": [0, 0.68611, 0.03194, 0, 0.86722],
        "923": [0, 0.68611, 0, 0, 0.80555],
        "926": [0, 0.68611, 0.07458, 0, 0.84125],
        "928": [0, 0.68611, 0.08229, 0, 0.98229],
        "931": [0, 0.68611, 0.05451, 0, 0.88507],
        "933": [0, 0.68611, 0.15972, 0, 0.67083],
        "934": [0, 0.68611, 0, 0, 0.76666],
        "936": [0, 0.68611, 0.11653, 0, 0.71402],
        "937": [0, 0.68611, 0.04835, 0, 0.8789],
        "945": [0, 0.44444, 0, 0, 0.76064],
        "946": [0.19444, 0.69444, 0.03403, 0, 0.65972],
        "947": [0.19444, 0.44444, 0.06389, 0, 0.59003],
        "948": [0, 0.69444, 0.03819, 0, 0.52222],
        "949": [0, 0.44444, 0, 0, 0.52882],
        "950": [0.19444, 0.69444, 0.06215, 0, 0.50833],
        "951": [0.19444, 0.44444, 0.03704, 0, 0.6],
        "952": [0, 0.69444, 0.03194, 0, 0.5618],
        "953": [0, 0.44444, 0, 0, 0.41204],
        "954": [0, 0.44444, 0, 0, 0.66759],
        "955": [0, 0.69444, 0, 0, 0.67083],
        "956": [0.19444, 0.44444, 0, 0, 0.70787],
        "957": [0, 0.44444, 0.06898, 0, 0.57685],
        "958": [0.19444, 0.69444, 0.03021, 0, 0.50833],
        "959": [0, 0.44444, 0, 0, 0.58472],
        "960": [0, 0.44444, 0.03704, 0, 0.68241],
        "961": [0.19444, 0.44444, 0, 0, 0.6118],
        "962": [0.09722, 0.44444, 0.07917, 0, 0.42361],
        "963": [0, 0.44444, 0.03704, 0, 0.68588],
        "964": [0, 0.44444, 0.13472, 0, 0.52083],
        "965": [0, 0.44444, 0.03704, 0, 0.63055],
        "966": [0.19444, 0.44444, 0, 0, 0.74722],
        "967": [0.19444, 0.44444, 0, 0, 0.71805],
        "968": [0.19444, 0.69444, 0.03704, 0, 0.75833],
        "969": [0, 0.44444, 0.03704, 0, 0.71782],
        "977": [0, 0.69444, 0, 0, 0.69155],
        "981": [0.19444, 0.69444, 0, 0, 0.7125],
        "982": [0, 0.44444, 0.03194, 0, 0.975],
        "1009": [0.19444, 0.44444, 0, 0, 0.6118],
        "1013": [0, 0.44444, 0, 0, 0.48333],
        "57649": [0, 0.44444, 0, 0, 0.39352],
        "57911": [0.19444, 0.44444, 0, 0, 0.43889]
      },
      "Math-Italic": {
        "32": [0, 0, 0, 0, 0.25],
        "48": [0, 0.43056, 0, 0, 0.5],
        "49": [0, 0.43056, 0, 0, 0.5],
        "50": [0, 0.43056, 0, 0, 0.5],
        "51": [0.19444, 0.43056, 0, 0, 0.5],
        "52": [0.19444, 0.43056, 0, 0, 0.5],
        "53": [0.19444, 0.43056, 0, 0, 0.5],
        "54": [0, 0.64444, 0, 0, 0.5],
        "55": [0.19444, 0.43056, 0, 0, 0.5],
        "56": [0, 0.64444, 0, 0, 0.5],
        "57": [0.19444, 0.43056, 0, 0, 0.5],
        "65": [0, 0.68333, 0, 0.13889, 0.75],
        "66": [0, 0.68333, 0.05017, 0.08334, 0.75851],
        "67": [0, 0.68333, 0.07153, 0.08334, 0.71472],
        "68": [0, 0.68333, 0.02778, 0.05556, 0.82792],
        "69": [0, 0.68333, 0.05764, 0.08334, 0.7382],
        "70": [0, 0.68333, 0.13889, 0.08334, 0.64306],
        "71": [0, 0.68333, 0, 0.08334, 0.78625],
        "72": [0, 0.68333, 0.08125, 0.05556, 0.83125],
        "73": [0, 0.68333, 0.07847, 0.11111, 0.43958],
        "74": [0, 0.68333, 0.09618, 0.16667, 0.55451],
        "75": [0, 0.68333, 0.07153, 0.05556, 0.84931],
        "76": [0, 0.68333, 0, 0.02778, 0.68056],
        "77": [0, 0.68333, 0.10903, 0.08334, 0.97014],
        "78": [0, 0.68333, 0.10903, 0.08334, 0.80347],
        "79": [0, 0.68333, 0.02778, 0.08334, 0.76278],
        "80": [0, 0.68333, 0.13889, 0.08334, 0.64201],
        "81": [0.19444, 0.68333, 0, 0.08334, 0.79056],
        "82": [0, 0.68333, 773e-5, 0.08334, 0.75929],
        "83": [0, 0.68333, 0.05764, 0.08334, 0.6132],
        "84": [0, 0.68333, 0.13889, 0.08334, 0.58438],
        "85": [0, 0.68333, 0.10903, 0.02778, 0.68278],
        "86": [0, 0.68333, 0.22222, 0, 0.58333],
        "87": [0, 0.68333, 0.13889, 0, 0.94445],
        "88": [0, 0.68333, 0.07847, 0.08334, 0.82847],
        "89": [0, 0.68333, 0.22222, 0, 0.58056],
        "90": [0, 0.68333, 0.07153, 0.08334, 0.68264],
        "97": [0, 0.43056, 0, 0, 0.52859],
        "98": [0, 0.69444, 0, 0, 0.42917],
        "99": [0, 0.43056, 0, 0.05556, 0.43276],
        "100": [0, 0.69444, 0, 0.16667, 0.52049],
        "101": [0, 0.43056, 0, 0.05556, 0.46563],
        "102": [0.19444, 0.69444, 0.10764, 0.16667, 0.48959],
        "103": [0.19444, 0.43056, 0.03588, 0.02778, 0.47697],
        "104": [0, 0.69444, 0, 0, 0.57616],
        "105": [0, 0.65952, 0, 0, 0.34451],
        "106": [0.19444, 0.65952, 0.05724, 0, 0.41181],
        "107": [0, 0.69444, 0.03148, 0, 0.5206],
        "108": [0, 0.69444, 0.01968, 0.08334, 0.29838],
        "109": [0, 0.43056, 0, 0, 0.87801],
        "110": [0, 0.43056, 0, 0, 0.60023],
        "111": [0, 0.43056, 0, 0.05556, 0.48472],
        "112": [0.19444, 0.43056, 0, 0.08334, 0.50313],
        "113": [0.19444, 0.43056, 0.03588, 0.08334, 0.44641],
        "114": [0, 0.43056, 0.02778, 0.05556, 0.45116],
        "115": [0, 0.43056, 0, 0.05556, 0.46875],
        "116": [0, 0.61508, 0, 0.08334, 0.36111],
        "117": [0, 0.43056, 0, 0.02778, 0.57246],
        "118": [0, 0.43056, 0.03588, 0.02778, 0.48472],
        "119": [0, 0.43056, 0.02691, 0.08334, 0.71592],
        "120": [0, 0.43056, 0, 0.02778, 0.57153],
        "121": [0.19444, 0.43056, 0.03588, 0.05556, 0.49028],
        "122": [0, 0.43056, 0.04398, 0.05556, 0.46505],
        "160": [0, 0, 0, 0, 0.25],
        "915": [0, 0.68333, 0.13889, 0.08334, 0.61528],
        "916": [0, 0.68333, 0, 0.16667, 0.83334],
        "920": [0, 0.68333, 0.02778, 0.08334, 0.76278],
        "923": [0, 0.68333, 0, 0.16667, 0.69445],
        "926": [0, 0.68333, 0.07569, 0.08334, 0.74236],
        "928": [0, 0.68333, 0.08125, 0.05556, 0.83125],
        "931": [0, 0.68333, 0.05764, 0.08334, 0.77986],
        "933": [0, 0.68333, 0.13889, 0.05556, 0.58333],
        "934": [0, 0.68333, 0, 0.08334, 0.66667],
        "936": [0, 0.68333, 0.11, 0.05556, 0.61222],
        "937": [0, 0.68333, 0.05017, 0.08334, 0.7724],
        "945": [0, 0.43056, 37e-4, 0.02778, 0.6397],
        "946": [0.19444, 0.69444, 0.05278, 0.08334, 0.56563],
        "947": [0.19444, 0.43056, 0.05556, 0, 0.51773],
        "948": [0, 0.69444, 0.03785, 0.05556, 0.44444],
        "949": [0, 0.43056, 0, 0.08334, 0.46632],
        "950": [0.19444, 0.69444, 0.07378, 0.08334, 0.4375],
        "951": [0.19444, 0.43056, 0.03588, 0.05556, 0.49653],
        "952": [0, 0.69444, 0.02778, 0.08334, 0.46944],
        "953": [0, 0.43056, 0, 0.05556, 0.35394],
        "954": [0, 0.43056, 0, 0, 0.57616],
        "955": [0, 0.69444, 0, 0, 0.58334],
        "956": [0.19444, 0.43056, 0, 0.02778, 0.60255],
        "957": [0, 0.43056, 0.06366, 0.02778, 0.49398],
        "958": [0.19444, 0.69444, 0.04601, 0.11111, 0.4375],
        "959": [0, 0.43056, 0, 0.05556, 0.48472],
        "960": [0, 0.43056, 0.03588, 0, 0.57003],
        "961": [0.19444, 0.43056, 0, 0.08334, 0.51702],
        "962": [0.09722, 0.43056, 0.07986, 0.08334, 0.36285],
        "963": [0, 0.43056, 0.03588, 0, 0.57141],
        "964": [0, 0.43056, 0.1132, 0.02778, 0.43715],
        "965": [0, 0.43056, 0.03588, 0.02778, 0.54028],
        "966": [0.19444, 0.43056, 0, 0.08334, 0.65417],
        "967": [0.19444, 0.43056, 0, 0.05556, 0.62569],
        "968": [0.19444, 0.69444, 0.03588, 0.11111, 0.65139],
        "969": [0, 0.43056, 0.03588, 0, 0.62245],
        "977": [0, 0.69444, 0, 0.08334, 0.59144],
        "981": [0.19444, 0.69444, 0, 0.08334, 0.59583],
        "982": [0, 0.43056, 0.02778, 0, 0.82813],
        "1009": [0.19444, 0.43056, 0, 0.08334, 0.51702],
        "1013": [0, 0.43056, 0, 0.05556, 0.4059],
        "57649": [0, 0.43056, 0, 0.02778, 0.32246],
        "57911": [0.19444, 0.43056, 0, 0.08334, 0.38403]
      },
      "SansSerif-Bold": {
        "32": [0, 0, 0, 0, 0.25],
        "33": [0, 0.69444, 0, 0, 0.36667],
        "34": [0, 0.69444, 0, 0, 0.55834],
        "35": [0.19444, 0.69444, 0, 0, 0.91667],
        "36": [0.05556, 0.75, 0, 0, 0.55],
        "37": [0.05556, 0.75, 0, 0, 1.02912],
        "38": [0, 0.69444, 0, 0, 0.83056],
        "39": [0, 0.69444, 0, 0, 0.30556],
        "40": [0.25, 0.75, 0, 0, 0.42778],
        "41": [0.25, 0.75, 0, 0, 0.42778],
        "42": [0, 0.75, 0, 0, 0.55],
        "43": [0.11667, 0.61667, 0, 0, 0.85556],
        "44": [0.10556, 0.13056, 0, 0, 0.30556],
        "45": [0, 0.45833, 0, 0, 0.36667],
        "46": [0, 0.13056, 0, 0, 0.30556],
        "47": [0.25, 0.75, 0, 0, 0.55],
        "48": [0, 0.69444, 0, 0, 0.55],
        "49": [0, 0.69444, 0, 0, 0.55],
        "50": [0, 0.69444, 0, 0, 0.55],
        "51": [0, 0.69444, 0, 0, 0.55],
        "52": [0, 0.69444, 0, 0, 0.55],
        "53": [0, 0.69444, 0, 0, 0.55],
        "54": [0, 0.69444, 0, 0, 0.55],
        "55": [0, 0.69444, 0, 0, 0.55],
        "56": [0, 0.69444, 0, 0, 0.55],
        "57": [0, 0.69444, 0, 0, 0.55],
        "58": [0, 0.45833, 0, 0, 0.30556],
        "59": [0.10556, 0.45833, 0, 0, 0.30556],
        "61": [-0.09375, 0.40625, 0, 0, 0.85556],
        "63": [0, 0.69444, 0, 0, 0.51945],
        "64": [0, 0.69444, 0, 0, 0.73334],
        "65": [0, 0.69444, 0, 0, 0.73334],
        "66": [0, 0.69444, 0, 0, 0.73334],
        "67": [0, 0.69444, 0, 0, 0.70278],
        "68": [0, 0.69444, 0, 0, 0.79445],
        "69": [0, 0.69444, 0, 0, 0.64167],
        "70": [0, 0.69444, 0, 0, 0.61111],
        "71": [0, 0.69444, 0, 0, 0.73334],
        "72": [0, 0.69444, 0, 0, 0.79445],
        "73": [0, 0.69444, 0, 0, 0.33056],
        "74": [0, 0.69444, 0, 0, 0.51945],
        "75": [0, 0.69444, 0, 0, 0.76389],
        "76": [0, 0.69444, 0, 0, 0.58056],
        "77": [0, 0.69444, 0, 0, 0.97778],
        "78": [0, 0.69444, 0, 0, 0.79445],
        "79": [0, 0.69444, 0, 0, 0.79445],
        "80": [0, 0.69444, 0, 0, 0.70278],
        "81": [0.10556, 0.69444, 0, 0, 0.79445],
        "82": [0, 0.69444, 0, 0, 0.70278],
        "83": [0, 0.69444, 0, 0, 0.61111],
        "84": [0, 0.69444, 0, 0, 0.73334],
        "85": [0, 0.69444, 0, 0, 0.76389],
        "86": [0, 0.69444, 0.01528, 0, 0.73334],
        "87": [0, 0.69444, 0.01528, 0, 1.03889],
        "88": [0, 0.69444, 0, 0, 0.73334],
        "89": [0, 0.69444, 0.0275, 0, 0.73334],
        "90": [0, 0.69444, 0, 0, 0.67223],
        "91": [0.25, 0.75, 0, 0, 0.34306],
        "93": [0.25, 0.75, 0, 0, 0.34306],
        "94": [0, 0.69444, 0, 0, 0.55],
        "95": [0.35, 0.10833, 0.03056, 0, 0.55],
        "97": [0, 0.45833, 0, 0, 0.525],
        "98": [0, 0.69444, 0, 0, 0.56111],
        "99": [0, 0.45833, 0, 0, 0.48889],
        "100": [0, 0.69444, 0, 0, 0.56111],
        "101": [0, 0.45833, 0, 0, 0.51111],
        "102": [0, 0.69444, 0.07639, 0, 0.33611],
        "103": [0.19444, 0.45833, 0.01528, 0, 0.55],
        "104": [0, 0.69444, 0, 0, 0.56111],
        "105": [0, 0.69444, 0, 0, 0.25556],
        "106": [0.19444, 0.69444, 0, 0, 0.28611],
        "107": [0, 0.69444, 0, 0, 0.53056],
        "108": [0, 0.69444, 0, 0, 0.25556],
        "109": [0, 0.45833, 0, 0, 0.86667],
        "110": [0, 0.45833, 0, 0, 0.56111],
        "111": [0, 0.45833, 0, 0, 0.55],
        "112": [0.19444, 0.45833, 0, 0, 0.56111],
        "113": [0.19444, 0.45833, 0, 0, 0.56111],
        "114": [0, 0.45833, 0.01528, 0, 0.37222],
        "115": [0, 0.45833, 0, 0, 0.42167],
        "116": [0, 0.58929, 0, 0, 0.40417],
        "117": [0, 0.45833, 0, 0, 0.56111],
        "118": [0, 0.45833, 0.01528, 0, 0.5],
        "119": [0, 0.45833, 0.01528, 0, 0.74445],
        "120": [0, 0.45833, 0, 0, 0.5],
        "121": [0.19444, 0.45833, 0.01528, 0, 0.5],
        "122": [0, 0.45833, 0, 0, 0.47639],
        "126": [0.35, 0.34444, 0, 0, 0.55],
        "160": [0, 0, 0, 0, 0.25],
        "168": [0, 0.69444, 0, 0, 0.55],
        "176": [0, 0.69444, 0, 0, 0.73334],
        "180": [0, 0.69444, 0, 0, 0.55],
        "184": [0.17014, 0, 0, 0, 0.48889],
        "305": [0, 0.45833, 0, 0, 0.25556],
        "567": [0.19444, 0.45833, 0, 0, 0.28611],
        "710": [0, 0.69444, 0, 0, 0.55],
        "711": [0, 0.63542, 0, 0, 0.55],
        "713": [0, 0.63778, 0, 0, 0.55],
        "728": [0, 0.69444, 0, 0, 0.55],
        "729": [0, 0.69444, 0, 0, 0.30556],
        "730": [0, 0.69444, 0, 0, 0.73334],
        "732": [0, 0.69444, 0, 0, 0.55],
        "733": [0, 0.69444, 0, 0, 0.55],
        "915": [0, 0.69444, 0, 0, 0.58056],
        "916": [0, 0.69444, 0, 0, 0.91667],
        "920": [0, 0.69444, 0, 0, 0.85556],
        "923": [0, 0.69444, 0, 0, 0.67223],
        "926": [0, 0.69444, 0, 0, 0.73334],
        "928": [0, 0.69444, 0, 0, 0.79445],
        "931": [0, 0.69444, 0, 0, 0.79445],
        "933": [0, 0.69444, 0, 0, 0.85556],
        "934": [0, 0.69444, 0, 0, 0.79445],
        "936": [0, 0.69444, 0, 0, 0.85556],
        "937": [0, 0.69444, 0, 0, 0.79445],
        "8211": [0, 0.45833, 0.03056, 0, 0.55],
        "8212": [0, 0.45833, 0.03056, 0, 1.10001],
        "8216": [0, 0.69444, 0, 0, 0.30556],
        "8217": [0, 0.69444, 0, 0, 0.30556],
        "8220": [0, 0.69444, 0, 0, 0.55834],
        "8221": [0, 0.69444, 0, 0, 0.55834]
      },
      "SansSerif-Italic": {
        "32": [0, 0, 0, 0, 0.25],
        "33": [0, 0.69444, 0.05733, 0, 0.31945],
        "34": [0, 0.69444, 316e-5, 0, 0.5],
        "35": [0.19444, 0.69444, 0.05087, 0, 0.83334],
        "36": [0.05556, 0.75, 0.11156, 0, 0.5],
        "37": [0.05556, 0.75, 0.03126, 0, 0.83334],
        "38": [0, 0.69444, 0.03058, 0, 0.75834],
        "39": [0, 0.69444, 0.07816, 0, 0.27778],
        "40": [0.25, 0.75, 0.13164, 0, 0.38889],
        "41": [0.25, 0.75, 0.02536, 0, 0.38889],
        "42": [0, 0.75, 0.11775, 0, 0.5],
        "43": [0.08333, 0.58333, 0.02536, 0, 0.77778],
        "44": [0.125, 0.08333, 0, 0, 0.27778],
        "45": [0, 0.44444, 0.01946, 0, 0.33333],
        "46": [0, 0.08333, 0, 0, 0.27778],
        "47": [0.25, 0.75, 0.13164, 0, 0.5],
        "48": [0, 0.65556, 0.11156, 0, 0.5],
        "49": [0, 0.65556, 0.11156, 0, 0.5],
        "50": [0, 0.65556, 0.11156, 0, 0.5],
        "51": [0, 0.65556, 0.11156, 0, 0.5],
        "52": [0, 0.65556, 0.11156, 0, 0.5],
        "53": [0, 0.65556, 0.11156, 0, 0.5],
        "54": [0, 0.65556, 0.11156, 0, 0.5],
        "55": [0, 0.65556, 0.11156, 0, 0.5],
        "56": [0, 0.65556, 0.11156, 0, 0.5],
        "57": [0, 0.65556, 0.11156, 0, 0.5],
        "58": [0, 0.44444, 0.02502, 0, 0.27778],
        "59": [0.125, 0.44444, 0.02502, 0, 0.27778],
        "61": [-0.13, 0.37, 0.05087, 0, 0.77778],
        "63": [0, 0.69444, 0.11809, 0, 0.47222],
        "64": [0, 0.69444, 0.07555, 0, 0.66667],
        "65": [0, 0.69444, 0, 0, 0.66667],
        "66": [0, 0.69444, 0.08293, 0, 0.66667],
        "67": [0, 0.69444, 0.11983, 0, 0.63889],
        "68": [0, 0.69444, 0.07555, 0, 0.72223],
        "69": [0, 0.69444, 0.11983, 0, 0.59722],
        "70": [0, 0.69444, 0.13372, 0, 0.56945],
        "71": [0, 0.69444, 0.11983, 0, 0.66667],
        "72": [0, 0.69444, 0.08094, 0, 0.70834],
        "73": [0, 0.69444, 0.13372, 0, 0.27778],
        "74": [0, 0.69444, 0.08094, 0, 0.47222],
        "75": [0, 0.69444, 0.11983, 0, 0.69445],
        "76": [0, 0.69444, 0, 0, 0.54167],
        "77": [0, 0.69444, 0.08094, 0, 0.875],
        "78": [0, 0.69444, 0.08094, 0, 0.70834],
        "79": [0, 0.69444, 0.07555, 0, 0.73611],
        "80": [0, 0.69444, 0.08293, 0, 0.63889],
        "81": [0.125, 0.69444, 0.07555, 0, 0.73611],
        "82": [0, 0.69444, 0.08293, 0, 0.64584],
        "83": [0, 0.69444, 0.09205, 0, 0.55556],
        "84": [0, 0.69444, 0.13372, 0, 0.68056],
        "85": [0, 0.69444, 0.08094, 0, 0.6875],
        "86": [0, 0.69444, 0.1615, 0, 0.66667],
        "87": [0, 0.69444, 0.1615, 0, 0.94445],
        "88": [0, 0.69444, 0.13372, 0, 0.66667],
        "89": [0, 0.69444, 0.17261, 0, 0.66667],
        "90": [0, 0.69444, 0.11983, 0, 0.61111],
        "91": [0.25, 0.75, 0.15942, 0, 0.28889],
        "93": [0.25, 0.75, 0.08719, 0, 0.28889],
        "94": [0, 0.69444, 0.0799, 0, 0.5],
        "95": [0.35, 0.09444, 0.08616, 0, 0.5],
        "97": [0, 0.44444, 981e-5, 0, 0.48056],
        "98": [0, 0.69444, 0.03057, 0, 0.51667],
        "99": [0, 0.44444, 0.08336, 0, 0.44445],
        "100": [0, 0.69444, 0.09483, 0, 0.51667],
        "101": [0, 0.44444, 0.06778, 0, 0.44445],
        "102": [0, 0.69444, 0.21705, 0, 0.30556],
        "103": [0.19444, 0.44444, 0.10836, 0, 0.5],
        "104": [0, 0.69444, 0.01778, 0, 0.51667],
        "105": [0, 0.67937, 0.09718, 0, 0.23889],
        "106": [0.19444, 0.67937, 0.09162, 0, 0.26667],
        "107": [0, 0.69444, 0.08336, 0, 0.48889],
        "108": [0, 0.69444, 0.09483, 0, 0.23889],
        "109": [0, 0.44444, 0.01778, 0, 0.79445],
        "110": [0, 0.44444, 0.01778, 0, 0.51667],
        "111": [0, 0.44444, 0.06613, 0, 0.5],
        "112": [0.19444, 0.44444, 0.0389, 0, 0.51667],
        "113": [0.19444, 0.44444, 0.04169, 0, 0.51667],
        "114": [0, 0.44444, 0.10836, 0, 0.34167],
        "115": [0, 0.44444, 0.0778, 0, 0.38333],
        "116": [0, 0.57143, 0.07225, 0, 0.36111],
        "117": [0, 0.44444, 0.04169, 0, 0.51667],
        "118": [0, 0.44444, 0.10836, 0, 0.46111],
        "119": [0, 0.44444, 0.10836, 0, 0.68334],
        "120": [0, 0.44444, 0.09169, 0, 0.46111],
        "121": [0.19444, 0.44444, 0.10836, 0, 0.46111],
        "122": [0, 0.44444, 0.08752, 0, 0.43472],
        "126": [0.35, 0.32659, 0.08826, 0, 0.5],
        "160": [0, 0, 0, 0, 0.25],
        "168": [0, 0.67937, 0.06385, 0, 0.5],
        "176": [0, 0.69444, 0, 0, 0.73752],
        "184": [0.17014, 0, 0, 0, 0.44445],
        "305": [0, 0.44444, 0.04169, 0, 0.23889],
        "567": [0.19444, 0.44444, 0.04169, 0, 0.26667],
        "710": [0, 0.69444, 0.0799, 0, 0.5],
        "711": [0, 0.63194, 0.08432, 0, 0.5],
        "713": [0, 0.60889, 0.08776, 0, 0.5],
        "714": [0, 0.69444, 0.09205, 0, 0.5],
        "715": [0, 0.69444, 0, 0, 0.5],
        "728": [0, 0.69444, 0.09483, 0, 0.5],
        "729": [0, 0.67937, 0.07774, 0, 0.27778],
        "730": [0, 0.69444, 0, 0, 0.73752],
        "732": [0, 0.67659, 0.08826, 0, 0.5],
        "733": [0, 0.69444, 0.09205, 0, 0.5],
        "915": [0, 0.69444, 0.13372, 0, 0.54167],
        "916": [0, 0.69444, 0, 0, 0.83334],
        "920": [0, 0.69444, 0.07555, 0, 0.77778],
        "923": [0, 0.69444, 0, 0, 0.61111],
        "926": [0, 0.69444, 0.12816, 0, 0.66667],
        "928": [0, 0.69444, 0.08094, 0, 0.70834],
        "931": [0, 0.69444, 0.11983, 0, 0.72222],
        "933": [0, 0.69444, 0.09031, 0, 0.77778],
        "934": [0, 0.69444, 0.04603, 0, 0.72222],
        "936": [0, 0.69444, 0.09031, 0, 0.77778],
        "937": [0, 0.69444, 0.08293, 0, 0.72222],
        "8211": [0, 0.44444, 0.08616, 0, 0.5],
        "8212": [0, 0.44444, 0.08616, 0, 1],
        "8216": [0, 0.69444, 0.07816, 0, 0.27778],
        "8217": [0, 0.69444, 0.07816, 0, 0.27778],
        "8220": [0, 0.69444, 0.14205, 0, 0.5],
        "8221": [0, 0.69444, 316e-5, 0, 0.5]
      },
      "SansSerif-Regular": {
        "32": [0, 0, 0, 0, 0.25],
        "33": [0, 0.69444, 0, 0, 0.31945],
        "34": [0, 0.69444, 0, 0, 0.5],
        "35": [0.19444, 0.69444, 0, 0, 0.83334],
        "36": [0.05556, 0.75, 0, 0, 0.5],
        "37": [0.05556, 0.75, 0, 0, 0.83334],
        "38": [0, 0.69444, 0, 0, 0.75834],
        "39": [0, 0.69444, 0, 0, 0.27778],
        "40": [0.25, 0.75, 0, 0, 0.38889],
        "41": [0.25, 0.75, 0, 0, 0.38889],
        "42": [0, 0.75, 0, 0, 0.5],
        "43": [0.08333, 0.58333, 0, 0, 0.77778],
        "44": [0.125, 0.08333, 0, 0, 0.27778],
        "45": [0, 0.44444, 0, 0, 0.33333],
        "46": [0, 0.08333, 0, 0, 0.27778],
        "47": [0.25, 0.75, 0, 0, 0.5],
        "48": [0, 0.65556, 0, 0, 0.5],
        "49": [0, 0.65556, 0, 0, 0.5],
        "50": [0, 0.65556, 0, 0, 0.5],
        "51": [0, 0.65556, 0, 0, 0.5],
        "52": [0, 0.65556, 0, 0, 0.5],
        "53": [0, 0.65556, 0, 0, 0.5],
        "54": [0, 0.65556, 0, 0, 0.5],
        "55": [0, 0.65556, 0, 0, 0.5],
        "56": [0, 0.65556, 0, 0, 0.5],
        "57": [0, 0.65556, 0, 0, 0.5],
        "58": [0, 0.44444, 0, 0, 0.27778],
        "59": [0.125, 0.44444, 0, 0, 0.27778],
        "61": [-0.13, 0.37, 0, 0, 0.77778],
        "63": [0, 0.69444, 0, 0, 0.47222],
        "64": [0, 0.69444, 0, 0, 0.66667],
        "65": [0, 0.69444, 0, 0, 0.66667],
        "66": [0, 0.69444, 0, 0, 0.66667],
        "67": [0, 0.69444, 0, 0, 0.63889],
        "68": [0, 0.69444, 0, 0, 0.72223],
        "69": [0, 0.69444, 0, 0, 0.59722],
        "70": [0, 0.69444, 0, 0, 0.56945],
        "71": [0, 0.69444, 0, 0, 0.66667],
        "72": [0, 0.69444, 0, 0, 0.70834],
        "73": [0, 0.69444, 0, 0, 0.27778],
        "74": [0, 0.69444, 0, 0, 0.47222],
        "75": [0, 0.69444, 0, 0, 0.69445],
        "76": [0, 0.69444, 0, 0, 0.54167],
        "77": [0, 0.69444, 0, 0, 0.875],
        "78": [0, 0.69444, 0, 0, 0.70834],
        "79": [0, 0.69444, 0, 0, 0.73611],
        "80": [0, 0.69444, 0, 0, 0.63889],
        "81": [0.125, 0.69444, 0, 0, 0.73611],
        "82": [0, 0.69444, 0, 0, 0.64584],
        "83": [0, 0.69444, 0, 0, 0.55556],
        "84": [0, 0.69444, 0, 0, 0.68056],
        "85": [0, 0.69444, 0, 0, 0.6875],
        "86": [0, 0.69444, 0.01389, 0, 0.66667],
        "87": [0, 0.69444, 0.01389, 0, 0.94445],
        "88": [0, 0.69444, 0, 0, 0.66667],
        "89": [0, 0.69444, 0.025, 0, 0.66667],
        "90": [0, 0.69444, 0, 0, 0.61111],
        "91": [0.25, 0.75, 0, 0, 0.28889],
        "93": [0.25, 0.75, 0, 0, 0.28889],
        "94": [0, 0.69444, 0, 0, 0.5],
        "95": [0.35, 0.09444, 0.02778, 0, 0.5],
        "97": [0, 0.44444, 0, 0, 0.48056],
        "98": [0, 0.69444, 0, 0, 0.51667],
        "99": [0, 0.44444, 0, 0, 0.44445],
        "100": [0, 0.69444, 0, 0, 0.51667],
        "101": [0, 0.44444, 0, 0, 0.44445],
        "102": [0, 0.69444, 0.06944, 0, 0.30556],
        "103": [0.19444, 0.44444, 0.01389, 0, 0.5],
        "104": [0, 0.69444, 0, 0, 0.51667],
        "105": [0, 0.67937, 0, 0, 0.23889],
        "106": [0.19444, 0.67937, 0, 0, 0.26667],
        "107": [0, 0.69444, 0, 0, 0.48889],
        "108": [0, 0.69444, 0, 0, 0.23889],
        "109": [0, 0.44444, 0, 0, 0.79445],
        "110": [0, 0.44444, 0, 0, 0.51667],
        "111": [0, 0.44444, 0, 0, 0.5],
        "112": [0.19444, 0.44444, 0, 0, 0.51667],
        "113": [0.19444, 0.44444, 0, 0, 0.51667],
        "114": [0, 0.44444, 0.01389, 0, 0.34167],
        "115": [0, 0.44444, 0, 0, 0.38333],
        "116": [0, 0.57143, 0, 0, 0.36111],
        "117": [0, 0.44444, 0, 0, 0.51667],
        "118": [0, 0.44444, 0.01389, 0, 0.46111],
        "119": [0, 0.44444, 0.01389, 0, 0.68334],
        "120": [0, 0.44444, 0, 0, 0.46111],
        "121": [0.19444, 0.44444, 0.01389, 0, 0.46111],
        "122": [0, 0.44444, 0, 0, 0.43472],
        "126": [0.35, 0.32659, 0, 0, 0.5],
        "160": [0, 0, 0, 0, 0.25],
        "168": [0, 0.67937, 0, 0, 0.5],
        "176": [0, 0.69444, 0, 0, 0.66667],
        "184": [0.17014, 0, 0, 0, 0.44445],
        "305": [0, 0.44444, 0, 0, 0.23889],
        "567": [0.19444, 0.44444, 0, 0, 0.26667],
        "710": [0, 0.69444, 0, 0, 0.5],
        "711": [0, 0.63194, 0, 0, 0.5],
        "713": [0, 0.60889, 0, 0, 0.5],
        "714": [0, 0.69444, 0, 0, 0.5],
        "715": [0, 0.69444, 0, 0, 0.5],
        "728": [0, 0.69444, 0, 0, 0.5],
        "729": [0, 0.67937, 0, 0, 0.27778],
        "730": [0, 0.69444, 0, 0, 0.66667],
        "732": [0, 0.67659, 0, 0, 0.5],
        "733": [0, 0.69444, 0, 0, 0.5],
        "915": [0, 0.69444, 0, 0, 0.54167],
        "916": [0, 0.69444, 0, 0, 0.83334],
        "920": [0, 0.69444, 0, 0, 0.77778],
        "923": [0, 0.69444, 0, 0, 0.61111],
        "926": [0, 0.69444, 0, 0, 0.66667],
        "928": [0, 0.69444, 0, 0, 0.70834],
        "931": [0, 0.69444, 0, 0, 0.72222],
        "933": [0, 0.69444, 0, 0, 0.77778],
        "934": [0, 0.69444, 0, 0, 0.72222],
        "936": [0, 0.69444, 0, 0, 0.77778],
        "937": [0, 0.69444, 0, 0, 0.72222],
        "8211": [0, 0.44444, 0.02778, 0, 0.5],
        "8212": [0, 0.44444, 0.02778, 0, 1],
        "8216": [0, 0.69444, 0, 0, 0.27778],
        "8217": [0, 0.69444, 0, 0, 0.27778],
        "8220": [0, 0.69444, 0, 0, 0.5],
        "8221": [0, 0.69444, 0, 0, 0.5]
      },
      "Script-Regular": {
        "32": [0, 0, 0, 0, 0.25],
        "65": [0, 0.7, 0.22925, 0, 0.80253],
        "66": [0, 0.7, 0.04087, 0, 0.90757],
        "67": [0, 0.7, 0.1689, 0, 0.66619],
        "68": [0, 0.7, 0.09371, 0, 0.77443],
        "69": [0, 0.7, 0.18583, 0, 0.56162],
        "70": [0, 0.7, 0.13634, 0, 0.89544],
        "71": [0, 0.7, 0.17322, 0, 0.60961],
        "72": [0, 0.7, 0.29694, 0, 0.96919],
        "73": [0, 0.7, 0.19189, 0, 0.80907],
        "74": [0.27778, 0.7, 0.19189, 0, 1.05159],
        "75": [0, 0.7, 0.31259, 0, 0.91364],
        "76": [0, 0.7, 0.19189, 0, 0.87373],
        "77": [0, 0.7, 0.15981, 0, 1.08031],
        "78": [0, 0.7, 0.3525, 0, 0.9015],
        "79": [0, 0.7, 0.08078, 0, 0.73787],
        "80": [0, 0.7, 0.08078, 0, 1.01262],
        "81": [0, 0.7, 0.03305, 0, 0.88282],
        "82": [0, 0.7, 0.06259, 0, 0.85],
        "83": [0, 0.7, 0.19189, 0, 0.86767],
        "84": [0, 0.7, 0.29087, 0, 0.74697],
        "85": [0, 0.7, 0.25815, 0, 0.79996],
        "86": [0, 0.7, 0.27523, 0, 0.62204],
        "87": [0, 0.7, 0.27523, 0, 0.80532],
        "88": [0, 0.7, 0.26006, 0, 0.94445],
        "89": [0, 0.7, 0.2939, 0, 0.70961],
        "90": [0, 0.7, 0.24037, 0, 0.8212],
        "160": [0, 0, 0, 0, 0.25]
      },
      "Size1-Regular": {
        "32": [0, 0, 0, 0, 0.25],
        "40": [0.35001, 0.85, 0, 0, 0.45834],
        "41": [0.35001, 0.85, 0, 0, 0.45834],
        "47": [0.35001, 0.85, 0, 0, 0.57778],
        "91": [0.35001, 0.85, 0, 0, 0.41667],
        "92": [0.35001, 0.85, 0, 0, 0.57778],
        "93": [0.35001, 0.85, 0, 0, 0.41667],
        "123": [0.35001, 0.85, 0, 0, 0.58334],
        "125": [0.35001, 0.85, 0, 0, 0.58334],
        "160": [0, 0, 0, 0, 0.25],
        "710": [0, 0.72222, 0, 0, 0.55556],
        "732": [0, 0.72222, 0, 0, 0.55556],
        "770": [0, 0.72222, 0, 0, 0.55556],
        "771": [0, 0.72222, 0, 0, 0.55556],
        "8214": [-99e-5, 0.601, 0, 0, 0.77778],
        "8593": [1e-5, 0.6, 0, 0, 0.66667],
        "8595": [1e-5, 0.6, 0, 0, 0.66667],
        "8657": [1e-5, 0.6, 0, 0, 0.77778],
        "8659": [1e-5, 0.6, 0, 0, 0.77778],
        "8719": [0.25001, 0.75, 0, 0, 0.94445],
        "8720": [0.25001, 0.75, 0, 0, 0.94445],
        "8721": [0.25001, 0.75, 0, 0, 1.05556],
        "8730": [0.35001, 0.85, 0, 0, 1],
        "8739": [-599e-5, 0.606, 0, 0, 0.33333],
        "8741": [-599e-5, 0.606, 0, 0, 0.55556],
        "8747": [0.30612, 0.805, 0.19445, 0, 0.47222],
        "8748": [0.306, 0.805, 0.19445, 0, 0.47222],
        "8749": [0.306, 0.805, 0.19445, 0, 0.47222],
        "8750": [0.30612, 0.805, 0.19445, 0, 0.47222],
        "8896": [0.25001, 0.75, 0, 0, 0.83334],
        "8897": [0.25001, 0.75, 0, 0, 0.83334],
        "8898": [0.25001, 0.75, 0, 0, 0.83334],
        "8899": [0.25001, 0.75, 0, 0, 0.83334],
        "8968": [0.35001, 0.85, 0, 0, 0.47222],
        "8969": [0.35001, 0.85, 0, 0, 0.47222],
        "8970": [0.35001, 0.85, 0, 0, 0.47222],
        "8971": [0.35001, 0.85, 0, 0, 0.47222],
        "9168": [-99e-5, 0.601, 0, 0, 0.66667],
        "10216": [0.35001, 0.85, 0, 0, 0.47222],
        "10217": [0.35001, 0.85, 0, 0, 0.47222],
        "10752": [0.25001, 0.75, 0, 0, 1.11111],
        "10753": [0.25001, 0.75, 0, 0, 1.11111],
        "10754": [0.25001, 0.75, 0, 0, 1.11111],
        "10756": [0.25001, 0.75, 0, 0, 0.83334],
        "10758": [0.25001, 0.75, 0, 0, 0.83334]
      },
      "Size2-Regular": {
        "32": [0, 0, 0, 0, 0.25],
        "40": [0.65002, 1.15, 0, 0, 0.59722],
        "41": [0.65002, 1.15, 0, 0, 0.59722],
        "47": [0.65002, 1.15, 0, 0, 0.81111],
        "91": [0.65002, 1.15, 0, 0, 0.47222],
        "92": [0.65002, 1.15, 0, 0, 0.81111],
        "93": [0.65002, 1.15, 0, 0, 0.47222],
        "123": [0.65002, 1.15, 0, 0, 0.66667],
        "125": [0.65002, 1.15, 0, 0, 0.66667],
        "160": [0, 0, 0, 0, 0.25],
        "710": [0, 0.75, 0, 0, 1],
        "732": [0, 0.75, 0, 0, 1],
        "770": [0, 0.75, 0, 0, 1],
        "771": [0, 0.75, 0, 0, 1],
        "8719": [0.55001, 1.05, 0, 0, 1.27778],
        "8720": [0.55001, 1.05, 0, 0, 1.27778],
        "8721": [0.55001, 1.05, 0, 0, 1.44445],
        "8730": [0.65002, 1.15, 0, 0, 1],
        "8747": [0.86225, 1.36, 0.44445, 0, 0.55556],
        "8748": [0.862, 1.36, 0.44445, 0, 0.55556],
        "8749": [0.862, 1.36, 0.44445, 0, 0.55556],
        "8750": [0.86225, 1.36, 0.44445, 0, 0.55556],
        "8896": [0.55001, 1.05, 0, 0, 1.11111],
        "8897": [0.55001, 1.05, 0, 0, 1.11111],
        "8898": [0.55001, 1.05, 0, 0, 1.11111],
        "8899": [0.55001, 1.05, 0, 0, 1.11111],
        "8968": [0.65002, 1.15, 0, 0, 0.52778],
        "8969": [0.65002, 1.15, 0, 0, 0.52778],
        "8970": [0.65002, 1.15, 0, 0, 0.52778],
        "8971": [0.65002, 1.15, 0, 0, 0.52778],
        "10216": [0.65002, 1.15, 0, 0, 0.61111],
        "10217": [0.65002, 1.15, 0, 0, 0.61111],
        "10752": [0.55001, 1.05, 0, 0, 1.51112],
        "10753": [0.55001, 1.05, 0, 0, 1.51112],
        "10754": [0.55001, 1.05, 0, 0, 1.51112],
        "10756": [0.55001, 1.05, 0, 0, 1.11111],
        "10758": [0.55001, 1.05, 0, 0, 1.11111]
      },
      "Size3-Regular": {
        "32": [0, 0, 0, 0, 0.25],
        "40": [0.95003, 1.45, 0, 0, 0.73611],
        "41": [0.95003, 1.45, 0, 0, 0.73611],
        "47": [0.95003, 1.45, 0, 0, 1.04445],
        "91": [0.95003, 1.45, 0, 0, 0.52778],
        "92": [0.95003, 1.45, 0, 0, 1.04445],
        "93": [0.95003, 1.45, 0, 0, 0.52778],
        "123": [0.95003, 1.45, 0, 0, 0.75],
        "125": [0.95003, 1.45, 0, 0, 0.75],
        "160": [0, 0, 0, 0, 0.25],
        "710": [0, 0.75, 0, 0, 1.44445],
        "732": [0, 0.75, 0, 0, 1.44445],
        "770": [0, 0.75, 0, 0, 1.44445],
        "771": [0, 0.75, 0, 0, 1.44445],
        "8730": [0.95003, 1.45, 0, 0, 1],
        "8968": [0.95003, 1.45, 0, 0, 0.58334],
        "8969": [0.95003, 1.45, 0, 0, 0.58334],
        "8970": [0.95003, 1.45, 0, 0, 0.58334],
        "8971": [0.95003, 1.45, 0, 0, 0.58334],
        "10216": [0.95003, 1.45, 0, 0, 0.75],
        "10217": [0.95003, 1.45, 0, 0, 0.75]
      },
      "Size4-Regular": {
        "32": [0, 0, 0, 0, 0.25],
        "40": [1.25003, 1.75, 0, 0, 0.79167],
        "41": [1.25003, 1.75, 0, 0, 0.79167],
        "47": [1.25003, 1.75, 0, 0, 1.27778],
        "91": [1.25003, 1.75, 0, 0, 0.58334],
        "92": [1.25003, 1.75, 0, 0, 1.27778],
        "93": [1.25003, 1.75, 0, 0, 0.58334],
        "123": [1.25003, 1.75, 0, 0, 0.80556],
        "125": [1.25003, 1.75, 0, 0, 0.80556],
        "160": [0, 0, 0, 0, 0.25],
        "710": [0, 0.825, 0, 0, 1.8889],
        "732": [0, 0.825, 0, 0, 1.8889],
        "770": [0, 0.825, 0, 0, 1.8889],
        "771": [0, 0.825, 0, 0, 1.8889],
        "8730": [1.25003, 1.75, 0, 0, 1],
        "8968": [1.25003, 1.75, 0, 0, 0.63889],
        "8969": [1.25003, 1.75, 0, 0, 0.63889],
        "8970": [1.25003, 1.75, 0, 0, 0.63889],
        "8971": [1.25003, 1.75, 0, 0, 0.63889],
        "9115": [0.64502, 1.155, 0, 0, 0.875],
        "9116": [1e-5, 0.6, 0, 0, 0.875],
        "9117": [0.64502, 1.155, 0, 0, 0.875],
        "9118": [0.64502, 1.155, 0, 0, 0.875],
        "9119": [1e-5, 0.6, 0, 0, 0.875],
        "9120": [0.64502, 1.155, 0, 0, 0.875],
        "9121": [0.64502, 1.155, 0, 0, 0.66667],
        "9122": [-99e-5, 0.601, 0, 0, 0.66667],
        "9123": [0.64502, 1.155, 0, 0, 0.66667],
        "9124": [0.64502, 1.155, 0, 0, 0.66667],
        "9125": [-99e-5, 0.601, 0, 0, 0.66667],
        "9126": [0.64502, 1.155, 0, 0, 0.66667],
        "9127": [1e-5, 0.9, 0, 0, 0.88889],
        "9128": [0.65002, 1.15, 0, 0, 0.88889],
        "9129": [0.90001, 0, 0, 0, 0.88889],
        "9130": [0, 0.3, 0, 0, 0.88889],
        "9131": [1e-5, 0.9, 0, 0, 0.88889],
        "9132": [0.65002, 1.15, 0, 0, 0.88889],
        "9133": [0.90001, 0, 0, 0, 0.88889],
        "9143": [0.88502, 0.915, 0, 0, 1.05556],
        "10216": [1.25003, 1.75, 0, 0, 0.80556],
        "10217": [1.25003, 1.75, 0, 0, 0.80556],
        "57344": [-499e-5, 0.605, 0, 0, 1.05556],
        "57345": [-499e-5, 0.605, 0, 0, 1.05556],
        "57680": [0, 0.12, 0, 0, 0.45],
        "57681": [0, 0.12, 0, 0, 0.45],
        "57682": [0, 0.12, 0, 0, 0.45],
        "57683": [0, 0.12, 0, 0, 0.45]
      },
      "Typewriter-Regular": {
        "32": [0, 0, 0, 0, 0.525],
        "33": [0, 0.61111, 0, 0, 0.525],
        "34": [0, 0.61111, 0, 0, 0.525],
        "35": [0, 0.61111, 0, 0, 0.525],
        "36": [0.08333, 0.69444, 0, 0, 0.525],
        "37": [0.08333, 0.69444, 0, 0, 0.525],
        "38": [0, 0.61111, 0, 0, 0.525],
        "39": [0, 0.61111, 0, 0, 0.525],
        "40": [0.08333, 0.69444, 0, 0, 0.525],
        "41": [0.08333, 0.69444, 0, 0, 0.525],
        "42": [0, 0.52083, 0, 0, 0.525],
        "43": [-0.08056, 0.53055, 0, 0, 0.525],
        "44": [0.13889, 0.125, 0, 0, 0.525],
        "45": [-0.08056, 0.53055, 0, 0, 0.525],
        "46": [0, 0.125, 0, 0, 0.525],
        "47": [0.08333, 0.69444, 0, 0, 0.525],
        "48": [0, 0.61111, 0, 0, 0.525],
        "49": [0, 0.61111, 0, 0, 0.525],
        "50": [0, 0.61111, 0, 0, 0.525],
        "51": [0, 0.61111, 0, 0, 0.525],
        "52": [0, 0.61111, 0, 0, 0.525],
        "53": [0, 0.61111, 0, 0, 0.525],
        "54": [0, 0.61111, 0, 0, 0.525],
        "55": [0, 0.61111, 0, 0, 0.525],
        "56": [0, 0.61111, 0, 0, 0.525],
        "57": [0, 0.61111, 0, 0, 0.525],
        "58": [0, 0.43056, 0, 0, 0.525],
        "59": [0.13889, 0.43056, 0, 0, 0.525],
        "60": [-0.05556, 0.55556, 0, 0, 0.525],
        "61": [-0.19549, 0.41562, 0, 0, 0.525],
        "62": [-0.05556, 0.55556, 0, 0, 0.525],
        "63": [0, 0.61111, 0, 0, 0.525],
        "64": [0, 0.61111, 0, 0, 0.525],
        "65": [0, 0.61111, 0, 0, 0.525],
        "66": [0, 0.61111, 0, 0, 0.525],
        "67": [0, 0.61111, 0, 0, 0.525],
        "68": [0, 0.61111, 0, 0, 0.525],
        "69": [0, 0.61111, 0, 0, 0.525],
        "70": [0, 0.61111, 0, 0, 0.525],
        "71": [0, 0.61111, 0, 0, 0.525],
        "72": [0, 0.61111, 0, 0, 0.525],
        "73": [0, 0.61111, 0, 0, 0.525],
        "74": [0, 0.61111, 0, 0, 0.525],
        "75": [0, 0.61111, 0, 0, 0.525],
        "76": [0, 0.61111, 0, 0, 0.525],
        "77": [0, 0.61111, 0, 0, 0.525],
        "78": [0, 0.61111, 0, 0, 0.525],
        "79": [0, 0.61111, 0, 0, 0.525],
        "80": [0, 0.61111, 0, 0, 0.525],
        "81": [0.13889, 0.61111, 0, 0, 0.525],
        "82": [0, 0.61111, 0, 0, 0.525],
        "83": [0, 0.61111, 0, 0, 0.525],
        "84": [0, 0.61111, 0, 0, 0.525],
        "85": [0, 0.61111, 0, 0, 0.525],
        "86": [0, 0.61111, 0, 0, 0.525],
        "87": [0, 0.61111, 0, 0, 0.525],
        "88": [0, 0.61111, 0, 0, 0.525],
        "89": [0, 0.61111, 0, 0, 0.525],
        "90": [0, 0.61111, 0, 0, 0.525],
        "91": [0.08333, 0.69444, 0, 0, 0.525],
        "92": [0.08333, 0.69444, 0, 0, 0.525],
        "93": [0.08333, 0.69444, 0, 0, 0.525],
        "94": [0, 0.61111, 0, 0, 0.525],
        "95": [0.09514, 0, 0, 0, 0.525],
        "96": [0, 0.61111, 0, 0, 0.525],
        "97": [0, 0.43056, 0, 0, 0.525],
        "98": [0, 0.61111, 0, 0, 0.525],
        "99": [0, 0.43056, 0, 0, 0.525],
        "100": [0, 0.61111, 0, 0, 0.525],
        "101": [0, 0.43056, 0, 0, 0.525],
        "102": [0, 0.61111, 0, 0, 0.525],
        "103": [0.22222, 0.43056, 0, 0, 0.525],
        "104": [0, 0.61111, 0, 0, 0.525],
        "105": [0, 0.61111, 0, 0, 0.525],
        "106": [0.22222, 0.61111, 0, 0, 0.525],
        "107": [0, 0.61111, 0, 0, 0.525],
        "108": [0, 0.61111, 0, 0, 0.525],
        "109": [0, 0.43056, 0, 0, 0.525],
        "110": [0, 0.43056, 0, 0, 0.525],
        "111": [0, 0.43056, 0, 0, 0.525],
        "112": [0.22222, 0.43056, 0, 0, 0.525],
        "113": [0.22222, 0.43056, 0, 0, 0.525],
        "114": [0, 0.43056, 0, 0, 0.525],
        "115": [0, 0.43056, 0, 0, 0.525],
        "116": [0, 0.55358, 0, 0, 0.525],
        "117": [0, 0.43056, 0, 0, 0.525],
        "118": [0, 0.43056, 0, 0, 0.525],
        "119": [0, 0.43056, 0, 0, 0.525],
        "120": [0, 0.43056, 0, 0, 0.525],
        "121": [0.22222, 0.43056, 0, 0, 0.525],
        "122": [0, 0.43056, 0, 0, 0.525],
        "123": [0.08333, 0.69444, 0, 0, 0.525],
        "124": [0.08333, 0.69444, 0, 0, 0.525],
        "125": [0.08333, 0.69444, 0, 0, 0.525],
        "126": [0, 0.61111, 0, 0, 0.525],
        "127": [0, 0.61111, 0, 0, 0.525],
        "160": [0, 0, 0, 0, 0.525],
        "176": [0, 0.61111, 0, 0, 0.525],
        "184": [0.19445, 0, 0, 0, 0.525],
        "305": [0, 0.43056, 0, 0, 0.525],
        "567": [0.22222, 0.43056, 0, 0, 0.525],
        "711": [0, 0.56597, 0, 0, 0.525],
        "713": [0, 0.56555, 0, 0, 0.525],
        "714": [0, 0.61111, 0, 0, 0.525],
        "715": [0, 0.61111, 0, 0, 0.525],
        "728": [0, 0.61111, 0, 0, 0.525],
        "730": [0, 0.61111, 0, 0, 0.525],
        "770": [0, 0.61111, 0, 0, 0.525],
        "771": [0, 0.61111, 0, 0, 0.525],
        "776": [0, 0.61111, 0, 0, 0.525],
        "915": [0, 0.61111, 0, 0, 0.525],
        "916": [0, 0.61111, 0, 0, 0.525],
        "920": [0, 0.61111, 0, 0, 0.525],
        "923": [0, 0.61111, 0, 0, 0.525],
        "926": [0, 0.61111, 0, 0, 0.525],
        "928": [0, 0.61111, 0, 0, 0.525],
        "931": [0, 0.61111, 0, 0, 0.525],
        "933": [0, 0.61111, 0, 0, 0.525],
        "934": [0, 0.61111, 0, 0, 0.525],
        "936": [0, 0.61111, 0, 0, 0.525],
        "937": [0, 0.61111, 0, 0, 0.525],
        "8216": [0, 0.61111, 0, 0, 0.525],
        "8217": [0, 0.61111, 0, 0, 0.525],
        "8242": [0, 0.61111, 0, 0, 0.525],
        "9251": [0.11111, 0.21944, 0, 0, 0.525]
      }
    };
    sigmasAndXis = {
      slant: [0.25, 0.25, 0.25],
      // sigma1
      space: [0, 0, 0],
      // sigma2
      stretch: [0, 0, 0],
      // sigma3
      shrink: [0, 0, 0],
      // sigma4
      xHeight: [0.431, 0.431, 0.431],
      // sigma5
      quad: [1, 1.171, 1.472],
      // sigma6
      extraSpace: [0, 0, 0],
      // sigma7
      num1: [0.677, 0.732, 0.925],
      // sigma8
      num2: [0.394, 0.384, 0.387],
      // sigma9
      num3: [0.444, 0.471, 0.504],
      // sigma10
      denom1: [0.686, 0.752, 1.025],
      // sigma11
      denom2: [0.345, 0.344, 0.532],
      // sigma12
      sup1: [0.413, 0.503, 0.504],
      // sigma13
      sup2: [0.363, 0.431, 0.404],
      // sigma14
      sup3: [0.289, 0.286, 0.294],
      // sigma15
      sub1: [0.15, 0.143, 0.2],
      // sigma16
      sub2: [0.247, 0.286, 0.4],
      // sigma17
      supDrop: [0.386, 0.353, 0.494],
      // sigma18
      subDrop: [0.05, 0.071, 0.1],
      // sigma19
      delim1: [2.39, 1.7, 1.98],
      // sigma20
      delim2: [1.01, 1.157, 1.42],
      // sigma21
      axisHeight: [0.25, 0.25, 0.25],
      // sigma22
      // These font metrics are extracted from TeX by using tftopl on cmex10.tfm;
      // they correspond to the font parameters of the extension fonts (family 3).
      // See the TeXbook, page 441. In AMSTeX, the extension fonts scale; to
      // match cmex7, we'd use cmex7.tfm values for script and scriptscript
      // values.
      defaultRuleThickness: [0.04, 0.049, 0.049],
      // xi8; cmex7: 0.049
      bigOpSpacing1: [0.111, 0.111, 0.111],
      // xi9
      bigOpSpacing2: [0.166, 0.166, 0.166],
      // xi10
      bigOpSpacing3: [0.2, 0.2, 0.2],
      // xi11
      bigOpSpacing4: [0.6, 0.611, 0.611],
      // xi12; cmex7: 0.611
      bigOpSpacing5: [0.1, 0.143, 0.143],
      // xi13; cmex7: 0.143
      // The \sqrt rule width is taken from the height of the surd character.
      // Since we use the same font at all sizes, this thickness doesn't scale.
      sqrtRuleThickness: [0.04, 0.04, 0.04],
      // This value determines how large a pt is, for metrics which are defined
      // in terms of pts.
      // This value is also used in katex.scss; if you change it make sure the
      // values match.
      ptPerEm: [10, 10, 10],
      // The space between adjacent `|` columns in an array definition. From
      // `\showthe\doublerulesep` in LaTeX. Equals 2.0 / ptPerEm.
      doubleRuleSep: [0.2, 0.2, 0.2],
      // The width of separator lines in {array} environments. From
      // `\showthe\arrayrulewidth` in LaTeX. Equals 0.4 / ptPerEm.
      arrayRuleWidth: [0.04, 0.04, 0.04],
      // Two values from LaTeX source2e:
      fboxsep: [0.3, 0.3, 0.3],
      //        3 pt / ptPerEm
      fboxrule: [0.04, 0.04, 0.04]
      // 0.4 pt / ptPerEm
    };
    extraCharacterMap = {
      // Latin-1
      "\xC5": "A",
      "\xD0": "D",
      "\xDE": "o",
      "\xE5": "a",
      "\xF0": "d",
      "\xFE": "o",
      // Cyrillic
      "\u0410": "A",
      "\u0411": "B",
      "\u0412": "B",
      "\u0413": "F",
      "\u0414": "A",
      "\u0415": "E",
      "\u0416": "K",
      "\u0417": "3",
      "\u0418": "N",
      "\u0419": "N",
      "\u041A": "K",
      "\u041B": "N",
      "\u041C": "M",
      "\u041D": "H",
      "\u041E": "O",
      "\u041F": "N",
      "\u0420": "P",
      "\u0421": "C",
      "\u0422": "T",
      "\u0423": "y",
      "\u0424": "O",
      "\u0425": "X",
      "\u0426": "U",
      "\u0427": "h",
      "\u0428": "W",
      "\u0429": "W",
      "\u042A": "B",
      "\u042B": "X",
      "\u042C": "B",
      "\u042D": "3",
      "\u042E": "X",
      "\u042F": "R",
      "\u0430": "a",
      "\u0431": "b",
      "\u0432": "a",
      "\u0433": "r",
      "\u0434": "y",
      "\u0435": "e",
      "\u0436": "m",
      "\u0437": "e",
      "\u0438": "n",
      "\u0439": "n",
      "\u043A": "n",
      "\u043B": "n",
      "\u043C": "m",
      "\u043D": "n",
      "\u043E": "o",
      "\u043F": "n",
      "\u0440": "p",
      "\u0441": "c",
      "\u0442": "o",
      "\u0443": "y",
      "\u0444": "b",
      "\u0445": "x",
      "\u0446": "n",
      "\u0447": "n",
      "\u0448": "w",
      "\u0449": "w",
      "\u044A": "a",
      "\u044B": "m",
      "\u044C": "a",
      "\u044D": "e",
      "\u044E": "m",
      "\u044F": "r"
    };
    fontMetricsBySizeIndex = {};
    symbols = {
      "math": {},
      "text": {}
    };
    math = "math";
    text = "text";
    main = "main";
    ams = "ams";
    accent = "accent-token";
    bin = "bin";
    close = "close";
    inner = "inner";
    mathord = "mathord";
    op = "op-token";
    open = "open";
    punct = "punct";
    rel = "rel";
    spacing = "spacing";
    textord = "textord";
    defineSymbol(math, main, rel, "\u2261", "\\equiv", true);
    defineSymbol(math, main, rel, "\u227A", "\\prec", true);
    defineSymbol(math, main, rel, "\u227B", "\\succ", true);
    defineSymbol(math, main, rel, "\u223C", "\\sim", true);
    defineSymbol(math, main, rel, "\u22A5", "\\perp");
    defineSymbol(math, main, rel, "\u2AAF", "\\preceq", true);
    defineSymbol(math, main, rel, "\u2AB0", "\\succeq", true);
    defineSymbol(math, main, rel, "\u2243", "\\simeq", true);
    defineSymbol(math, main, rel, "\u2223", "\\mid", true);
    defineSymbol(math, main, rel, "\u226A", "\\ll", true);
    defineSymbol(math, main, rel, "\u226B", "\\gg", true);
    defineSymbol(math, main, rel, "\u224D", "\\asymp", true);
    defineSymbol(math, main, rel, "\u2225", "\\parallel");
    defineSymbol(math, main, rel, "\u22C8", "\\bowtie", true);
    defineSymbol(math, main, rel, "\u2323", "\\smile", true);
    defineSymbol(math, main, rel, "\u2291", "\\sqsubseteq", true);
    defineSymbol(math, main, rel, "\u2292", "\\sqsupseteq", true);
    defineSymbol(math, main, rel, "\u2250", "\\doteq", true);
    defineSymbol(math, main, rel, "\u2322", "\\frown", true);
    defineSymbol(math, main, rel, "\u220B", "\\ni", true);
    defineSymbol(math, main, rel, "\u221D", "\\propto", true);
    defineSymbol(math, main, rel, "\u22A2", "\\vdash", true);
    defineSymbol(math, main, rel, "\u22A3", "\\dashv", true);
    defineSymbol(math, main, rel, "\u220B", "\\owns");
    defineSymbol(math, main, punct, ".", "\\ldotp");
    defineSymbol(math, main, punct, "\u22C5", "\\cdotp");
    defineSymbol(math, main, punct, "\u22C5", "\xB7");
    defineSymbol(text, main, textord, "\u22C5", "\xB7");
    defineSymbol(math, main, textord, "#", "\\#");
    defineSymbol(text, main, textord, "#", "\\#");
    defineSymbol(math, main, textord, "&", "\\&");
    defineSymbol(text, main, textord, "&", "\\&");
    defineSymbol(math, main, textord, "\u2135", "\\aleph", true);
    defineSymbol(math, main, textord, "\u2200", "\\forall", true);
    defineSymbol(math, main, textord, "\u210F", "\\hbar", true);
    defineSymbol(math, main, textord, "\u2203", "\\exists", true);
    defineSymbol(math, main, textord, "\u2207", "\\nabla", true);
    defineSymbol(math, main, textord, "\u266D", "\\flat", true);
    defineSymbol(math, main, textord, "\u2113", "\\ell", true);
    defineSymbol(math, main, textord, "\u266E", "\\natural", true);
    defineSymbol(math, main, textord, "\u2663", "\\clubsuit", true);
    defineSymbol(math, main, textord, "\u2118", "\\wp", true);
    defineSymbol(math, main, textord, "\u266F", "\\sharp", true);
    defineSymbol(math, main, textord, "\u2662", "\\diamondsuit", true);
    defineSymbol(math, main, textord, "\u211C", "\\Re", true);
    defineSymbol(math, main, textord, "\u2661", "\\heartsuit", true);
    defineSymbol(math, main, textord, "\u2111", "\\Im", true);
    defineSymbol(math, main, textord, "\u2660", "\\spadesuit", true);
    defineSymbol(math, main, textord, "\xA7", "\\S", true);
    defineSymbol(text, main, textord, "\xA7", "\\S");
    defineSymbol(math, main, textord, "\xB6", "\\P", true);
    defineSymbol(text, main, textord, "\xB6", "\\P");
    defineSymbol(math, main, textord, "\u2020", "\\dag");
    defineSymbol(text, main, textord, "\u2020", "\\dag");
    defineSymbol(text, main, textord, "\u2020", "\\textdagger");
    defineSymbol(math, main, textord, "\u2021", "\\ddag");
    defineSymbol(text, main, textord, "\u2021", "\\ddag");
    defineSymbol(text, main, textord, "\u2021", "\\textdaggerdbl");
    defineSymbol(math, main, close, "\u23B1", "\\rmoustache", true);
    defineSymbol(math, main, open, "\u23B0", "\\lmoustache", true);
    defineSymbol(math, main, close, "\u27EF", "\\rgroup", true);
    defineSymbol(math, main, open, "\u27EE", "\\lgroup", true);
    defineSymbol(math, main, bin, "\u2213", "\\mp", true);
    defineSymbol(math, main, bin, "\u2296", "\\ominus", true);
    defineSymbol(math, main, bin, "\u228E", "\\uplus", true);
    defineSymbol(math, main, bin, "\u2293", "\\sqcap", true);
    defineSymbol(math, main, bin, "\u2217", "\\ast");
    defineSymbol(math, main, bin, "\u2294", "\\sqcup", true);
    defineSymbol(math, main, bin, "\u25EF", "\\bigcirc", true);
    defineSymbol(math, main, bin, "\u2219", "\\bullet", true);
    defineSymbol(math, main, bin, "\u2021", "\\ddagger");
    defineSymbol(math, main, bin, "\u2240", "\\wr", true);
    defineSymbol(math, main, bin, "\u2A3F", "\\amalg");
    defineSymbol(math, main, bin, "&", "\\And");
    defineSymbol(math, main, rel, "\u27F5", "\\longleftarrow", true);
    defineSymbol(math, main, rel, "\u21D0", "\\Leftarrow", true);
    defineSymbol(math, main, rel, "\u27F8", "\\Longleftarrow", true);
    defineSymbol(math, main, rel, "\u27F6", "\\longrightarrow", true);
    defineSymbol(math, main, rel, "\u21D2", "\\Rightarrow", true);
    defineSymbol(math, main, rel, "\u27F9", "\\Longrightarrow", true);
    defineSymbol(math, main, rel, "\u2194", "\\leftrightarrow", true);
    defineSymbol(math, main, rel, "\u27F7", "\\longleftrightarrow", true);
    defineSymbol(math, main, rel, "\u21D4", "\\Leftrightarrow", true);
    defineSymbol(math, main, rel, "\u27FA", "\\Longleftrightarrow", true);
    defineSymbol(math, main, rel, "\u21A6", "\\mapsto", true);
    defineSymbol(math, main, rel, "\u27FC", "\\longmapsto", true);
    defineSymbol(math, main, rel, "\u2197", "\\nearrow", true);
    defineSymbol(math, main, rel, "\u21A9", "\\hookleftarrow", true);
    defineSymbol(math, main, rel, "\u21AA", "\\hookrightarrow", true);
    defineSymbol(math, main, rel, "\u2198", "\\searrow", true);
    defineSymbol(math, main, rel, "\u21BC", "\\leftharpoonup", true);
    defineSymbol(math, main, rel, "\u21C0", "\\rightharpoonup", true);
    defineSymbol(math, main, rel, "\u2199", "\\swarrow", true);
    defineSymbol(math, main, rel, "\u21BD", "\\leftharpoondown", true);
    defineSymbol(math, main, rel, "\u21C1", "\\rightharpoondown", true);
    defineSymbol(math, main, rel, "\u2196", "\\nwarrow", true);
    defineSymbol(math, main, rel, "\u21CC", "\\rightleftharpoons", true);
    defineSymbol(math, ams, rel, "\u226E", "\\nless", true);
    defineSymbol(math, ams, rel, "\uE010", "\\@nleqslant");
    defineSymbol(math, ams, rel, "\uE011", "\\@nleqq");
    defineSymbol(math, ams, rel, "\u2A87", "\\lneq", true);
    defineSymbol(math, ams, rel, "\u2268", "\\lneqq", true);
    defineSymbol(math, ams, rel, "\uE00C", "\\@lvertneqq");
    defineSymbol(math, ams, rel, "\u22E6", "\\lnsim", true);
    defineSymbol(math, ams, rel, "\u2A89", "\\lnapprox", true);
    defineSymbol(math, ams, rel, "\u2280", "\\nprec", true);
    defineSymbol(math, ams, rel, "\u22E0", "\\npreceq", true);
    defineSymbol(math, ams, rel, "\u22E8", "\\precnsim", true);
    defineSymbol(math, ams, rel, "\u2AB9", "\\precnapprox", true);
    defineSymbol(math, ams, rel, "\u2241", "\\nsim", true);
    defineSymbol(math, ams, rel, "\uE006", "\\@nshortmid");
    defineSymbol(math, ams, rel, "\u2224", "\\nmid", true);
    defineSymbol(math, ams, rel, "\u22AC", "\\nvdash", true);
    defineSymbol(math, ams, rel, "\u22AD", "\\nvDash", true);
    defineSymbol(math, ams, rel, "\u22EA", "\\ntriangleleft");
    defineSymbol(math, ams, rel, "\u22EC", "\\ntrianglelefteq", true);
    defineSymbol(math, ams, rel, "\u228A", "\\subsetneq", true);
    defineSymbol(math, ams, rel, "\uE01A", "\\@varsubsetneq");
    defineSymbol(math, ams, rel, "\u2ACB", "\\subsetneqq", true);
    defineSymbol(math, ams, rel, "\uE017", "\\@varsubsetneqq");
    defineSymbol(math, ams, rel, "\u226F", "\\ngtr", true);
    defineSymbol(math, ams, rel, "\uE00F", "\\@ngeqslant");
    defineSymbol(math, ams, rel, "\uE00E", "\\@ngeqq");
    defineSymbol(math, ams, rel, "\u2A88", "\\gneq", true);
    defineSymbol(math, ams, rel, "\u2269", "\\gneqq", true);
    defineSymbol(math, ams, rel, "\uE00D", "\\@gvertneqq");
    defineSymbol(math, ams, rel, "\u22E7", "\\gnsim", true);
    defineSymbol(math, ams, rel, "\u2A8A", "\\gnapprox", true);
    defineSymbol(math, ams, rel, "\u2281", "\\nsucc", true);
    defineSymbol(math, ams, rel, "\u22E1", "\\nsucceq", true);
    defineSymbol(math, ams, rel, "\u22E9", "\\succnsim", true);
    defineSymbol(math, ams, rel, "\u2ABA", "\\succnapprox", true);
    defineSymbol(math, ams, rel, "\u2246", "\\ncong", true);
    defineSymbol(math, ams, rel, "\uE007", "\\@nshortparallel");
    defineSymbol(math, ams, rel, "\u2226", "\\nparallel", true);
    defineSymbol(math, ams, rel, "\u22AF", "\\nVDash", true);
    defineSymbol(math, ams, rel, "\u22EB", "\\ntriangleright");
    defineSymbol(math, ams, rel, "\u22ED", "\\ntrianglerighteq", true);
    defineSymbol(math, ams, rel, "\uE018", "\\@nsupseteqq");
    defineSymbol(math, ams, rel, "\u228B", "\\supsetneq", true);
    defineSymbol(math, ams, rel, "\uE01B", "\\@varsupsetneq");
    defineSymbol(math, ams, rel, "\u2ACC", "\\supsetneqq", true);
    defineSymbol(math, ams, rel, "\uE019", "\\@varsupsetneqq");
    defineSymbol(math, ams, rel, "\u22AE", "\\nVdash", true);
    defineSymbol(math, ams, rel, "\u2AB5", "\\precneqq", true);
    defineSymbol(math, ams, rel, "\u2AB6", "\\succneqq", true);
    defineSymbol(math, ams, rel, "\uE016", "\\@nsubseteqq");
    defineSymbol(math, ams, bin, "\u22B4", "\\unlhd");
    defineSymbol(math, ams, bin, "\u22B5", "\\unrhd");
    defineSymbol(math, ams, rel, "\u219A", "\\nleftarrow", true);
    defineSymbol(math, ams, rel, "\u219B", "\\nrightarrow", true);
    defineSymbol(math, ams, rel, "\u21CD", "\\nLeftarrow", true);
    defineSymbol(math, ams, rel, "\u21CF", "\\nRightarrow", true);
    defineSymbol(math, ams, rel, "\u21AE", "\\nleftrightarrow", true);
    defineSymbol(math, ams, rel, "\u21CE", "\\nLeftrightarrow", true);
    defineSymbol(math, ams, rel, "\u25B3", "\\vartriangle");
    defineSymbol(math, ams, textord, "\u210F", "\\hslash");
    defineSymbol(math, ams, textord, "\u25BD", "\\triangledown");
    defineSymbol(math, ams, textord, "\u25CA", "\\lozenge");
    defineSymbol(math, ams, textord, "\u24C8", "\\circledS");
    defineSymbol(math, ams, textord, "\xAE", "\\circledR");
    defineSymbol(text, ams, textord, "\xAE", "\\circledR");
    defineSymbol(math, ams, textord, "\u2221", "\\measuredangle", true);
    defineSymbol(math, ams, textord, "\u2204", "\\nexists");
    defineSymbol(math, ams, textord, "\u2127", "\\mho");
    defineSymbol(math, ams, textord, "\u2132", "\\Finv", true);
    defineSymbol(math, ams, textord, "\u2141", "\\Game", true);
    defineSymbol(math, ams, textord, "\u2035", "\\backprime");
    defineSymbol(math, ams, textord, "\u25B2", "\\blacktriangle");
    defineSymbol(math, ams, textord, "\u25BC", "\\blacktriangledown");
    defineSymbol(math, ams, textord, "\u25A0", "\\blacksquare");
    defineSymbol(math, ams, textord, "\u29EB", "\\blacklozenge");
    defineSymbol(math, ams, textord, "\u2605", "\\bigstar");
    defineSymbol(math, ams, textord, "\u2222", "\\sphericalangle", true);
    defineSymbol(math, ams, textord, "\u2201", "\\complement", true);
    defineSymbol(math, ams, textord, "\xF0", "\\eth", true);
    defineSymbol(text, main, textord, "\xF0", "\xF0");
    defineSymbol(math, ams, textord, "\u2571", "\\diagup");
    defineSymbol(math, ams, textord, "\u2572", "\\diagdown");
    defineSymbol(math, ams, textord, "\u25A1", "\\square");
    defineSymbol(math, ams, textord, "\u25A1", "\\Box");
    defineSymbol(math, ams, textord, "\u25CA", "\\Diamond");
    defineSymbol(math, ams, textord, "\xA5", "\\yen", true);
    defineSymbol(text, ams, textord, "\xA5", "\\yen", true);
    defineSymbol(math, ams, textord, "\u2713", "\\checkmark", true);
    defineSymbol(text, ams, textord, "\u2713", "\\checkmark");
    defineSymbol(math, ams, textord, "\u2136", "\\beth", true);
    defineSymbol(math, ams, textord, "\u2138", "\\daleth", true);
    defineSymbol(math, ams, textord, "\u2137", "\\gimel", true);
    defineSymbol(math, ams, textord, "\u03DD", "\\digamma", true);
    defineSymbol(math, ams, textord, "\u03F0", "\\varkappa");
    defineSymbol(math, ams, open, "\u250C", "\\@ulcorner", true);
    defineSymbol(math, ams, close, "\u2510", "\\@urcorner", true);
    defineSymbol(math, ams, open, "\u2514", "\\@llcorner", true);
    defineSymbol(math, ams, close, "\u2518", "\\@lrcorner", true);
    defineSymbol(math, ams, rel, "\u2266", "\\leqq", true);
    defineSymbol(math, ams, rel, "\u2A7D", "\\leqslant", true);
    defineSymbol(math, ams, rel, "\u2A95", "\\eqslantless", true);
    defineSymbol(math, ams, rel, "\u2272", "\\lesssim", true);
    defineSymbol(math, ams, rel, "\u2A85", "\\lessapprox", true);
    defineSymbol(math, ams, rel, "\u224A", "\\approxeq", true);
    defineSymbol(math, ams, bin, "\u22D6", "\\lessdot");
    defineSymbol(math, ams, rel, "\u22D8", "\\lll", true);
    defineSymbol(math, ams, rel, "\u2276", "\\lessgtr", true);
    defineSymbol(math, ams, rel, "\u22DA", "\\lesseqgtr", true);
    defineSymbol(math, ams, rel, "\u2A8B", "\\lesseqqgtr", true);
    defineSymbol(math, ams, rel, "\u2251", "\\doteqdot");
    defineSymbol(math, ams, rel, "\u2253", "\\risingdotseq", true);
    defineSymbol(math, ams, rel, "\u2252", "\\fallingdotseq", true);
    defineSymbol(math, ams, rel, "\u223D", "\\backsim", true);
    defineSymbol(math, ams, rel, "\u22CD", "\\backsimeq", true);
    defineSymbol(math, ams, rel, "\u2AC5", "\\subseteqq", true);
    defineSymbol(math, ams, rel, "\u22D0", "\\Subset", true);
    defineSymbol(math, ams, rel, "\u228F", "\\sqsubset", true);
    defineSymbol(math, ams, rel, "\u227C", "\\preccurlyeq", true);
    defineSymbol(math, ams, rel, "\u22DE", "\\curlyeqprec", true);
    defineSymbol(math, ams, rel, "\u227E", "\\precsim", true);
    defineSymbol(math, ams, rel, "\u2AB7", "\\precapprox", true);
    defineSymbol(math, ams, rel, "\u22B2", "\\vartriangleleft");
    defineSymbol(math, ams, rel, "\u22B4", "\\trianglelefteq");
    defineSymbol(math, ams, rel, "\u22A8", "\\vDash", true);
    defineSymbol(math, ams, rel, "\u22AA", "\\Vvdash", true);
    defineSymbol(math, ams, rel, "\u2323", "\\smallsmile");
    defineSymbol(math, ams, rel, "\u2322", "\\smallfrown");
    defineSymbol(math, ams, rel, "\u224F", "\\bumpeq", true);
    defineSymbol(math, ams, rel, "\u224E", "\\Bumpeq", true);
    defineSymbol(math, ams, rel, "\u2267", "\\geqq", true);
    defineSymbol(math, ams, rel, "\u2A7E", "\\geqslant", true);
    defineSymbol(math, ams, rel, "\u2A96", "\\eqslantgtr", true);
    defineSymbol(math, ams, rel, "\u2273", "\\gtrsim", true);
    defineSymbol(math, ams, rel, "\u2A86", "\\gtrapprox", true);
    defineSymbol(math, ams, bin, "\u22D7", "\\gtrdot");
    defineSymbol(math, ams, rel, "\u22D9", "\\ggg", true);
    defineSymbol(math, ams, rel, "\u2277", "\\gtrless", true);
    defineSymbol(math, ams, rel, "\u22DB", "\\gtreqless", true);
    defineSymbol(math, ams, rel, "\u2A8C", "\\gtreqqless", true);
    defineSymbol(math, ams, rel, "\u2256", "\\eqcirc", true);
    defineSymbol(math, ams, rel, "\u2257", "\\circeq", true);
    defineSymbol(math, ams, rel, "\u225C", "\\triangleq", true);
    defineSymbol(math, ams, rel, "\u223C", "\\thicksim");
    defineSymbol(math, ams, rel, "\u2248", "\\thickapprox");
    defineSymbol(math, ams, rel, "\u2AC6", "\\supseteqq", true);
    defineSymbol(math, ams, rel, "\u22D1", "\\Supset", true);
    defineSymbol(math, ams, rel, "\u2290", "\\sqsupset", true);
    defineSymbol(math, ams, rel, "\u227D", "\\succcurlyeq", true);
    defineSymbol(math, ams, rel, "\u22DF", "\\curlyeqsucc", true);
    defineSymbol(math, ams, rel, "\u227F", "\\succsim", true);
    defineSymbol(math, ams, rel, "\u2AB8", "\\succapprox", true);
    defineSymbol(math, ams, rel, "\u22B3", "\\vartriangleright");
    defineSymbol(math, ams, rel, "\u22B5", "\\trianglerighteq");
    defineSymbol(math, ams, rel, "\u22A9", "\\Vdash", true);
    defineSymbol(math, ams, rel, "\u2223", "\\shortmid");
    defineSymbol(math, ams, rel, "\u2225", "\\shortparallel");
    defineSymbol(math, ams, rel, "\u226C", "\\between", true);
    defineSymbol(math, ams, rel, "\u22D4", "\\pitchfork", true);
    defineSymbol(math, ams, rel, "\u221D", "\\varpropto");
    defineSymbol(math, ams, rel, "\u25C0", "\\blacktriangleleft");
    defineSymbol(math, ams, rel, "\u2234", "\\therefore", true);
    defineSymbol(math, ams, rel, "\u220D", "\\backepsilon");
    defineSymbol(math, ams, rel, "\u25B6", "\\blacktriangleright");
    defineSymbol(math, ams, rel, "\u2235", "\\because", true);
    defineSymbol(math, ams, rel, "\u22D8", "\\llless");
    defineSymbol(math, ams, rel, "\u22D9", "\\gggtr");
    defineSymbol(math, ams, bin, "\u22B2", "\\lhd");
    defineSymbol(math, ams, bin, "\u22B3", "\\rhd");
    defineSymbol(math, ams, rel, "\u2242", "\\eqsim", true);
    defineSymbol(math, main, rel, "\u22C8", "\\Join");
    defineSymbol(math, ams, rel, "\u2251", "\\Doteq", true);
    defineSymbol(math, ams, bin, "\u2214", "\\dotplus", true);
    defineSymbol(math, ams, bin, "\u2216", "\\smallsetminus");
    defineSymbol(math, ams, bin, "\u22D2", "\\Cap", true);
    defineSymbol(math, ams, bin, "\u22D3", "\\Cup", true);
    defineSymbol(math, ams, bin, "\u2A5E", "\\doublebarwedge", true);
    defineSymbol(math, ams, bin, "\u229F", "\\boxminus", true);
    defineSymbol(math, ams, bin, "\u229E", "\\boxplus", true);
    defineSymbol(math, ams, bin, "\u22C7", "\\divideontimes", true);
    defineSymbol(math, ams, bin, "\u22C9", "\\ltimes", true);
    defineSymbol(math, ams, bin, "\u22CA", "\\rtimes", true);
    defineSymbol(math, ams, bin, "\u22CB", "\\leftthreetimes", true);
    defineSymbol(math, ams, bin, "\u22CC", "\\rightthreetimes", true);
    defineSymbol(math, ams, bin, "\u22CF", "\\curlywedge", true);
    defineSymbol(math, ams, bin, "\u22CE", "\\curlyvee", true);
    defineSymbol(math, ams, bin, "\u229D", "\\circleddash", true);
    defineSymbol(math, ams, bin, "\u229B", "\\circledast", true);
    defineSymbol(math, ams, bin, "\u22C5", "\\centerdot");
    defineSymbol(math, ams, bin, "\u22BA", "\\intercal", true);
    defineSymbol(math, ams, bin, "\u22D2", "\\doublecap");
    defineSymbol(math, ams, bin, "\u22D3", "\\doublecup");
    defineSymbol(math, ams, bin, "\u22A0", "\\boxtimes", true);
    defineSymbol(math, ams, rel, "\u21E2", "\\dashrightarrow", true);
    defineSymbol(math, ams, rel, "\u21E0", "\\dashleftarrow", true);
    defineSymbol(math, ams, rel, "\u21C7", "\\leftleftarrows", true);
    defineSymbol(math, ams, rel, "\u21C6", "\\leftrightarrows", true);
    defineSymbol(math, ams, rel, "\u21DA", "\\Lleftarrow", true);
    defineSymbol(math, ams, rel, "\u219E", "\\twoheadleftarrow", true);
    defineSymbol(math, ams, rel, "\u21A2", "\\leftarrowtail", true);
    defineSymbol(math, ams, rel, "\u21AB", "\\looparrowleft", true);
    defineSymbol(math, ams, rel, "\u21CB", "\\leftrightharpoons", true);
    defineSymbol(math, ams, rel, "\u21B6", "\\curvearrowleft", true);
    defineSymbol(math, ams, rel, "\u21BA", "\\circlearrowleft", true);
    defineSymbol(math, ams, rel, "\u21B0", "\\Lsh", true);
    defineSymbol(math, ams, rel, "\u21C8", "\\upuparrows", true);
    defineSymbol(math, ams, rel, "\u21BF", "\\upharpoonleft", true);
    defineSymbol(math, ams, rel, "\u21C3", "\\downharpoonleft", true);
    defineSymbol(math, main, rel, "\u22B6", "\\origof", true);
    defineSymbol(math, main, rel, "\u22B7", "\\imageof", true);
    defineSymbol(math, ams, rel, "\u22B8", "\\multimap", true);
    defineSymbol(math, ams, rel, "\u21AD", "\\leftrightsquigarrow", true);
    defineSymbol(math, ams, rel, "\u21C9", "\\rightrightarrows", true);
    defineSymbol(math, ams, rel, "\u21C4", "\\rightleftarrows", true);
    defineSymbol(math, ams, rel, "\u21A0", "\\twoheadrightarrow", true);
    defineSymbol(math, ams, rel, "\u21A3", "\\rightarrowtail", true);
    defineSymbol(math, ams, rel, "\u21AC", "\\looparrowright", true);
    defineSymbol(math, ams, rel, "\u21B7", "\\curvearrowright", true);
    defineSymbol(math, ams, rel, "\u21BB", "\\circlearrowright", true);
    defineSymbol(math, ams, rel, "\u21B1", "\\Rsh", true);
    defineSymbol(math, ams, rel, "\u21CA", "\\downdownarrows", true);
    defineSymbol(math, ams, rel, "\u21BE", "\\upharpoonright", true);
    defineSymbol(math, ams, rel, "\u21C2", "\\downharpoonright", true);
    defineSymbol(math, ams, rel, "\u21DD", "\\rightsquigarrow", true);
    defineSymbol(math, ams, rel, "\u21DD", "\\leadsto");
    defineSymbol(math, ams, rel, "\u21DB", "\\Rrightarrow", true);
    defineSymbol(math, ams, rel, "\u21BE", "\\restriction");
    defineSymbol(math, main, textord, "\u2018", "`");
    defineSymbol(math, main, textord, "$", "\\$");
    defineSymbol(text, main, textord, "$", "\\$");
    defineSymbol(text, main, textord, "$", "\\textdollar");
    defineSymbol(math, main, textord, "%", "\\%");
    defineSymbol(text, main, textord, "%", "\\%");
    defineSymbol(math, main, textord, "_", "\\_");
    defineSymbol(text, main, textord, "_", "\\_");
    defineSymbol(text, main, textord, "_", "\\textunderscore");
    defineSymbol(math, main, textord, "\u2220", "\\angle", true);
    defineSymbol(math, main, textord, "\u221E", "\\infty", true);
    defineSymbol(math, main, textord, "\u2032", "\\prime");
    defineSymbol(math, main, textord, "\u25B3", "\\triangle");
    defineSymbol(math, main, textord, "\u0393", "\\Gamma", true);
    defineSymbol(math, main, textord, "\u0394", "\\Delta", true);
    defineSymbol(math, main, textord, "\u0398", "\\Theta", true);
    defineSymbol(math, main, textord, "\u039B", "\\Lambda", true);
    defineSymbol(math, main, textord, "\u039E", "\\Xi", true);
    defineSymbol(math, main, textord, "\u03A0", "\\Pi", true);
    defineSymbol(math, main, textord, "\u03A3", "\\Sigma", true);
    defineSymbol(math, main, textord, "\u03A5", "\\Upsilon", true);
    defineSymbol(math, main, textord, "\u03A6", "\\Phi", true);
    defineSymbol(math, main, textord, "\u03A8", "\\Psi", true);
    defineSymbol(math, main, textord, "\u03A9", "\\Omega", true);
    defineSymbol(math, main, textord, "A", "\u0391");
    defineSymbol(math, main, textord, "B", "\u0392");
    defineSymbol(math, main, textord, "E", "\u0395");
    defineSymbol(math, main, textord, "Z", "\u0396");
    defineSymbol(math, main, textord, "H", "\u0397");
    defineSymbol(math, main, textord, "I", "\u0399");
    defineSymbol(math, main, textord, "K", "\u039A");
    defineSymbol(math, main, textord, "M", "\u039C");
    defineSymbol(math, main, textord, "N", "\u039D");
    defineSymbol(math, main, textord, "O", "\u039F");
    defineSymbol(math, main, textord, "P", "\u03A1");
    defineSymbol(math, main, textord, "T", "\u03A4");
    defineSymbol(math, main, textord, "X", "\u03A7");
    defineSymbol(math, main, textord, "\xAC", "\\neg", true);
    defineSymbol(math, main, textord, "\xAC", "\\lnot");
    defineSymbol(math, main, textord, "\u22A4", "\\top");
    defineSymbol(math, main, textord, "\u22A5", "\\bot");
    defineSymbol(math, main, textord, "\u2205", "\\emptyset");
    defineSymbol(math, ams, textord, "\u2205", "\\varnothing");
    defineSymbol(math, main, mathord, "\u03B1", "\\alpha", true);
    defineSymbol(math, main, mathord, "\u03B2", "\\beta", true);
    defineSymbol(math, main, mathord, "\u03B3", "\\gamma", true);
    defineSymbol(math, main, mathord, "\u03B4", "\\delta", true);
    defineSymbol(math, main, mathord, "\u03F5", "\\epsilon", true);
    defineSymbol(math, main, mathord, "\u03B6", "\\zeta", true);
    defineSymbol(math, main, mathord, "\u03B7", "\\eta", true);
    defineSymbol(math, main, mathord, "\u03B8", "\\theta", true);
    defineSymbol(math, main, mathord, "\u03B9", "\\iota", true);
    defineSymbol(math, main, mathord, "\u03BA", "\\kappa", true);
    defineSymbol(math, main, mathord, "\u03BB", "\\lambda", true);
    defineSymbol(math, main, mathord, "\u03BC", "\\mu", true);
    defineSymbol(math, main, mathord, "\u03BD", "\\nu", true);
    defineSymbol(math, main, mathord, "\u03BE", "\\xi", true);
    defineSymbol(math, main, mathord, "\u03BF", "\\omicron", true);
    defineSymbol(math, main, mathord, "\u03C0", "\\pi", true);
    defineSymbol(math, main, mathord, "\u03C1", "\\rho", true);
    defineSymbol(math, main, mathord, "\u03C3", "\\sigma", true);
    defineSymbol(math, main, mathord, "\u03C4", "\\tau", true);
    defineSymbol(math, main, mathord, "\u03C5", "\\upsilon", true);
    defineSymbol(math, main, mathord, "\u03D5", "\\phi", true);
    defineSymbol(math, main, mathord, "\u03C7", "\\chi", true);
    defineSymbol(math, main, mathord, "\u03C8", "\\psi", true);
    defineSymbol(math, main, mathord, "\u03C9", "\\omega", true);
    defineSymbol(math, main, mathord, "\u03B5", "\\varepsilon", true);
    defineSymbol(math, main, mathord, "\u03D1", "\\vartheta", true);
    defineSymbol(math, main, mathord, "\u03D6", "\\varpi", true);
    defineSymbol(math, main, mathord, "\u03F1", "\\varrho", true);
    defineSymbol(math, main, mathord, "\u03C2", "\\varsigma", true);
    defineSymbol(math, main, mathord, "\u03C6", "\\varphi", true);
    defineSymbol(math, main, bin, "\u2217", "*", true);
    defineSymbol(math, main, bin, "+", "+");
    defineSymbol(math, main, bin, "\u2212", "-", true);
    defineSymbol(math, main, bin, "\u22C5", "\\cdot", true);
    defineSymbol(math, main, bin, "\u2218", "\\circ", true);
    defineSymbol(math, main, bin, "\xF7", "\\div", true);
    defineSymbol(math, main, bin, "\xB1", "\\pm", true);
    defineSymbol(math, main, bin, "\xD7", "\\times", true);
    defineSymbol(math, main, bin, "\u2229", "\\cap", true);
    defineSymbol(math, main, bin, "\u222A", "\\cup", true);
    defineSymbol(math, main, bin, "\u2216", "\\setminus", true);
    defineSymbol(math, main, bin, "\u2227", "\\land");
    defineSymbol(math, main, bin, "\u2228", "\\lor");
    defineSymbol(math, main, bin, "\u2227", "\\wedge", true);
    defineSymbol(math, main, bin, "\u2228", "\\vee", true);
    defineSymbol(math, main, textord, "\u221A", "\\surd");
    defineSymbol(math, main, open, "\u27E8", "\\langle", true);
    defineSymbol(math, main, open, "\u2223", "\\lvert");
    defineSymbol(math, main, open, "\u2225", "\\lVert");
    defineSymbol(math, main, close, "?", "?");
    defineSymbol(math, main, close, "!", "!");
    defineSymbol(math, main, close, "\u27E9", "\\rangle", true);
    defineSymbol(math, main, close, "\u2223", "\\rvert");
    defineSymbol(math, main, close, "\u2225", "\\rVert");
    defineSymbol(math, main, rel, "=", "=");
    defineSymbol(math, main, rel, ":", ":");
    defineSymbol(math, main, rel, "\u2248", "\\approx", true);
    defineSymbol(math, main, rel, "\u2245", "\\cong", true);
    defineSymbol(math, main, rel, "\u2265", "\\ge");
    defineSymbol(math, main, rel, "\u2265", "\\geq", true);
    defineSymbol(math, main, rel, "\u2190", "\\gets");
    defineSymbol(math, main, rel, ">", "\\gt", true);
    defineSymbol(math, main, rel, "\u2208", "\\in", true);
    defineSymbol(math, main, rel, "\uE020", "\\@not");
    defineSymbol(math, main, rel, "\u2282", "\\subset", true);
    defineSymbol(math, main, rel, "\u2283", "\\supset", true);
    defineSymbol(math, main, rel, "\u2286", "\\subseteq", true);
    defineSymbol(math, main, rel, "\u2287", "\\supseteq", true);
    defineSymbol(math, ams, rel, "\u2288", "\\nsubseteq", true);
    defineSymbol(math, ams, rel, "\u2289", "\\nsupseteq", true);
    defineSymbol(math, main, rel, "\u22A8", "\\models");
    defineSymbol(math, main, rel, "\u2190", "\\leftarrow", true);
    defineSymbol(math, main, rel, "\u2264", "\\le");
    defineSymbol(math, main, rel, "\u2264", "\\leq", true);
    defineSymbol(math, main, rel, "<", "\\lt", true);
    defineSymbol(math, main, rel, "\u2192", "\\rightarrow", true);
    defineSymbol(math, main, rel, "\u2192", "\\to");
    defineSymbol(math, ams, rel, "\u2271", "\\ngeq", true);
    defineSymbol(math, ams, rel, "\u2270", "\\nleq", true);
    defineSymbol(math, main, spacing, "\xA0", "\\ ");
    defineSymbol(math, main, spacing, "\xA0", "\\space");
    defineSymbol(math, main, spacing, "\xA0", "\\nobreakspace");
    defineSymbol(text, main, spacing, "\xA0", "\\ ");
    defineSymbol(text, main, spacing, "\xA0", " ");
    defineSymbol(text, main, spacing, "\xA0", "\\space");
    defineSymbol(text, main, spacing, "\xA0", "\\nobreakspace");
    defineSymbol(math, main, spacing, "", "\\nobreak");
    defineSymbol(math, main, spacing, "", "\\allowbreak");
    defineSymbol(math, main, punct, ",", ",");
    defineSymbol(math, main, punct, ";", ";");
    defineSymbol(math, ams, bin, "\u22BC", "\\barwedge", true);
    defineSymbol(math, ams, bin, "\u22BB", "\\veebar", true);
    defineSymbol(math, main, bin, "\u2299", "\\odot", true);
    defineSymbol(math, main, bin, "\u2295", "\\oplus", true);
    defineSymbol(math, main, bin, "\u2297", "\\otimes", true);
    defineSymbol(math, main, textord, "\u2202", "\\partial", true);
    defineSymbol(math, main, bin, "\u2298", "\\oslash", true);
    defineSymbol(math, ams, bin, "\u229A", "\\circledcirc", true);
    defineSymbol(math, ams, bin, "\u22A1", "\\boxdot", true);
    defineSymbol(math, main, bin, "\u25B3", "\\bigtriangleup");
    defineSymbol(math, main, bin, "\u25BD", "\\bigtriangledown");
    defineSymbol(math, main, bin, "\u2020", "\\dagger");
    defineSymbol(math, main, bin, "\u22C4", "\\diamond");
    defineSymbol(math, main, bin, "\u22C6", "\\star");
    defineSymbol(math, main, bin, "\u25C3", "\\triangleleft");
    defineSymbol(math, main, bin, "\u25B9", "\\triangleright");
    defineSymbol(math, main, open, "{", "\\{");
    defineSymbol(text, main, textord, "{", "\\{");
    defineSymbol(text, main, textord, "{", "\\textbraceleft");
    defineSymbol(math, main, close, "}", "\\}");
    defineSymbol(text, main, textord, "}", "\\}");
    defineSymbol(text, main, textord, "}", "\\textbraceright");
    defineSymbol(math, main, open, "{", "\\lbrace");
    defineSymbol(math, main, close, "}", "\\rbrace");
    defineSymbol(math, main, open, "[", "\\lbrack", true);
    defineSymbol(text, main, textord, "[", "\\lbrack", true);
    defineSymbol(math, main, close, "]", "\\rbrack", true);
    defineSymbol(text, main, textord, "]", "\\rbrack", true);
    defineSymbol(math, main, open, "(", "\\lparen", true);
    defineSymbol(math, main, close, ")", "\\rparen", true);
    defineSymbol(text, main, textord, "<", "\\textless", true);
    defineSymbol(text, main, textord, ">", "\\textgreater", true);
    defineSymbol(math, main, open, "\u230A", "\\lfloor", true);
    defineSymbol(math, main, close, "\u230B", "\\rfloor", true);
    defineSymbol(math, main, open, "\u2308", "\\lceil", true);
    defineSymbol(math, main, close, "\u2309", "\\rceil", true);
    defineSymbol(math, main, textord, "\\", "\\backslash");
    defineSymbol(math, main, textord, "\u2223", "|");
    defineSymbol(math, main, textord, "\u2223", "\\vert");
    defineSymbol(text, main, textord, "|", "\\textbar", true);
    defineSymbol(math, main, textord, "\u2225", "\\|");
    defineSymbol(math, main, textord, "\u2225", "\\Vert");
    defineSymbol(text, main, textord, "\u2225", "\\textbardbl");
    defineSymbol(text, main, textord, "~", "\\textasciitilde");
    defineSymbol(text, main, textord, "\\", "\\textbackslash");
    defineSymbol(text, main, textord, "^", "\\textasciicircum");
    defineSymbol(math, main, rel, "\u2191", "\\uparrow", true);
    defineSymbol(math, main, rel, "\u21D1", "\\Uparrow", true);
    defineSymbol(math, main, rel, "\u2193", "\\downarrow", true);
    defineSymbol(math, main, rel, "\u21D3", "\\Downarrow", true);
    defineSymbol(math, main, rel, "\u2195", "\\updownarrow", true);
    defineSymbol(math, main, rel, "\u21D5", "\\Updownarrow", true);
    defineSymbol(math, main, op, "\u2210", "\\coprod");
    defineSymbol(math, main, op, "\u22C1", "\\bigvee");
    defineSymbol(math, main, op, "\u22C0", "\\bigwedge");
    defineSymbol(math, main, op, "\u2A04", "\\biguplus");
    defineSymbol(math, main, op, "\u22C2", "\\bigcap");
    defineSymbol(math, main, op, "\u22C3", "\\bigcup");
    defineSymbol(math, main, op, "\u222B", "\\int");
    defineSymbol(math, main, op, "\u222B", "\\intop");
    defineSymbol(math, main, op, "\u222C", "\\iint");
    defineSymbol(math, main, op, "\u222D", "\\iiint");
    defineSymbol(math, main, op, "\u220F", "\\prod");
    defineSymbol(math, main, op, "\u2211", "\\sum");
    defineSymbol(math, main, op, "\u2A02", "\\bigotimes");
    defineSymbol(math, main, op, "\u2A01", "\\bigoplus");
    defineSymbol(math, main, op, "\u2A00", "\\bigodot");
    defineSymbol(math, main, op, "\u222E", "\\oint");
    defineSymbol(math, main, op, "\u222F", "\\oiint");
    defineSymbol(math, main, op, "\u2230", "\\oiiint");
    defineSymbol(math, main, op, "\u2A06", "\\bigsqcup");
    defineSymbol(math, main, op, "\u222B", "\\smallint");
    defineSymbol(text, main, inner, "\u2026", "\\textellipsis");
    defineSymbol(math, main, inner, "\u2026", "\\mathellipsis");
    defineSymbol(text, main, inner, "\u2026", "\\ldots", true);
    defineSymbol(math, main, inner, "\u2026", "\\ldots", true);
    defineSymbol(math, main, inner, "\u22EF", "\\@cdots", true);
    defineSymbol(math, main, inner, "\u22F1", "\\ddots", true);
    defineSymbol(math, main, textord, "\u22EE", "\\varvdots");
    defineSymbol(text, main, textord, "\u22EE", "\\varvdots");
    defineSymbol(math, main, accent, "\u02CA", "\\acute");
    defineSymbol(math, main, accent, "\u02CB", "\\grave");
    defineSymbol(math, main, accent, "\xA8", "\\ddot");
    defineSymbol(math, main, accent, "~", "\\tilde");
    defineSymbol(math, main, accent, "\u02C9", "\\bar");
    defineSymbol(math, main, accent, "\u02D8", "\\breve");
    defineSymbol(math, main, accent, "\u02C7", "\\check");
    defineSymbol(math, main, accent, "^", "\\hat");
    defineSymbol(math, main, accent, "\u20D7", "\\vec");
    defineSymbol(math, main, accent, "\u02D9", "\\dot");
    defineSymbol(math, main, accent, "\u02DA", "\\mathring");
    defineSymbol(math, main, mathord, "\uE131", "\\@imath");
    defineSymbol(math, main, mathord, "\uE237", "\\@jmath");
    defineSymbol(math, main, textord, "\u0131", "\u0131");
    defineSymbol(math, main, textord, "\u0237", "\u0237");
    defineSymbol(text, main, textord, "\u0131", "\\i", true);
    defineSymbol(text, main, textord, "\u0237", "\\j", true);
    defineSymbol(text, main, textord, "\xDF", "\\ss", true);
    defineSymbol(text, main, textord, "\xE6", "\\ae", true);
    defineSymbol(text, main, textord, "\u0153", "\\oe", true);
    defineSymbol(text, main, textord, "\xF8", "\\o", true);
    defineSymbol(text, main, textord, "\xC6", "\\AE", true);
    defineSymbol(text, main, textord, "\u0152", "\\OE", true);
    defineSymbol(text, main, textord, "\xD8", "\\O", true);
    defineSymbol(text, main, accent, "\u02CA", "\\'");
    defineSymbol(text, main, accent, "\u02CB", "\\`");
    defineSymbol(text, main, accent, "\u02C6", "\\^");
    defineSymbol(text, main, accent, "\u02DC", "\\~");
    defineSymbol(text, main, accent, "\u02C9", "\\=");
    defineSymbol(text, main, accent, "\u02D8", "\\u");
    defineSymbol(text, main, accent, "\u02D9", "\\.");
    defineSymbol(text, main, accent, "\xB8", "\\c");
    defineSymbol(text, main, accent, "\u02DA", "\\r");
    defineSymbol(text, main, accent, "\u02C7", "\\v");
    defineSymbol(text, main, accent, "\xA8", '\\"');
    defineSymbol(text, main, accent, "\u02DD", "\\H");
    defineSymbol(text, main, accent, "\u25EF", "\\textcircled");
    ligatures = {
      "--": true,
      "---": true,
      "``": true,
      "''": true
    };
    defineSymbol(text, main, textord, "\u2013", "--", true);
    defineSymbol(text, main, textord, "\u2013", "\\textendash");
    defineSymbol(text, main, textord, "\u2014", "---", true);
    defineSymbol(text, main, textord, "\u2014", "\\textemdash");
    defineSymbol(text, main, textord, "\u2018", "`", true);
    defineSymbol(text, main, textord, "\u2018", "\\textquoteleft");
    defineSymbol(text, main, textord, "\u2019", "'", true);
    defineSymbol(text, main, textord, "\u2019", "\\textquoteright");
    defineSymbol(text, main, textord, "\u201C", "``", true);
    defineSymbol(text, main, textord, "\u201C", "\\textquotedblleft");
    defineSymbol(text, main, textord, "\u201D", "''", true);
    defineSymbol(text, main, textord, "\u201D", "\\textquotedblright");
    defineSymbol(math, main, textord, "\xB0", "\\degree", true);
    defineSymbol(text, main, textord, "\xB0", "\\degree");
    defineSymbol(text, main, textord, "\xB0", "\\textdegree", true);
    defineSymbol(math, main, textord, "\xA3", "\\pounds");
    defineSymbol(math, main, textord, "\xA3", "\\mathsterling", true);
    defineSymbol(text, main, textord, "\xA3", "\\pounds");
    defineSymbol(text, main, textord, "\xA3", "\\textsterling", true);
    defineSymbol(math, ams, textord, "\u2720", "\\maltese");
    defineSymbol(text, ams, textord, "\u2720", "\\maltese");
    mathTextSymbols = '0123456789/@."';
    for (i = 0; i < mathTextSymbols.length; i++) {
      ch = mathTextSymbols.charAt(i);
      defineSymbol(math, main, textord, ch, ch);
    }
    textSymbols = '0123456789!@*()-=+";:?/.,';
    for (_i = 0; _i < textSymbols.length; _i++) {
      _ch = textSymbols.charAt(_i);
      defineSymbol(text, main, textord, _ch, _ch);
    }
    letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
    for (_i2 = 0; _i2 < letters.length; _i2++) {
      _ch2 = letters.charAt(_i2);
      defineSymbol(math, main, mathord, _ch2, _ch2);
      defineSymbol(text, main, textord, _ch2, _ch2);
    }
    defineSymbol(math, ams, textord, "C", "\u2102");
    defineSymbol(text, ams, textord, "C", "\u2102");
    defineSymbol(math, ams, textord, "H", "\u210D");
    defineSymbol(text, ams, textord, "H", "\u210D");
    defineSymbol(math, ams, textord, "N", "\u2115");
    defineSymbol(text, ams, textord, "N", "\u2115");
    defineSymbol(math, ams, textord, "P", "\u2119");
    defineSymbol(text, ams, textord, "P", "\u2119");
    defineSymbol(math, ams, textord, "Q", "\u211A");
    defineSymbol(text, ams, textord, "Q", "\u211A");
    defineSymbol(math, ams, textord, "R", "\u211D");
    defineSymbol(text, ams, textord, "R", "\u211D");
    defineSymbol(math, ams, textord, "Z", "\u2124");
    defineSymbol(text, ams, textord, "Z", "\u2124");
    defineSymbol(math, main, mathord, "h", "\u210E");
    defineSymbol(text, main, mathord, "h", "\u210E");
    for (_i3 = 0; _i3 < letters.length; _i3++) {
      _ch3 = letters.charAt(_i3);
      wideChar = String.fromCharCode(55349, 56320 + _i3);
      defineSymbol(math, main, mathord, _ch3, wideChar);
      defineSymbol(text, main, textord, _ch3, wideChar);
      wideChar = String.fromCharCode(55349, 56372 + _i3);
      defineSymbol(math, main, mathord, _ch3, wideChar);
      defineSymbol(text, main, textord, _ch3, wideChar);
      wideChar = String.fromCharCode(55349, 56424 + _i3);
      defineSymbol(math, main, mathord, _ch3, wideChar);
      defineSymbol(text, main, textord, _ch3, wideChar);
      wideChar = String.fromCharCode(55349, 56580 + _i3);
      defineSymbol(math, main, mathord, _ch3, wideChar);
      defineSymbol(text, main, textord, _ch3, wideChar);
      wideChar = String.fromCharCode(55349, 56684 + _i3);
      defineSymbol(math, main, mathord, _ch3, wideChar);
      defineSymbol(text, main, textord, _ch3, wideChar);
      wideChar = String.fromCharCode(55349, 56736 + _i3);
      defineSymbol(math, main, mathord, _ch3, wideChar);
      defineSymbol(text, main, textord, _ch3, wideChar);
      wideChar = String.fromCharCode(55349, 56788 + _i3);
      defineSymbol(math, main, mathord, _ch3, wideChar);
      defineSymbol(text, main, textord, _ch3, wideChar);
      wideChar = String.fromCharCode(55349, 56840 + _i3);
      defineSymbol(math, main, mathord, _ch3, wideChar);
      defineSymbol(text, main, textord, _ch3, wideChar);
      wideChar = String.fromCharCode(55349, 56944 + _i3);
      defineSymbol(math, main, mathord, _ch3, wideChar);
      defineSymbol(text, main, textord, _ch3, wideChar);
      if (_i3 < 26) {
        wideChar = String.fromCharCode(55349, 56632 + _i3);
        defineSymbol(math, main, mathord, _ch3, wideChar);
        defineSymbol(text, main, textord, _ch3, wideChar);
        wideChar = String.fromCharCode(55349, 56476 + _i3);
        defineSymbol(math, main, mathord, _ch3, wideChar);
        defineSymbol(text, main, textord, _ch3, wideChar);
      }
    }
    wideChar = String.fromCharCode(55349, 56668);
    defineSymbol(math, main, mathord, "k", wideChar);
    defineSymbol(text, main, textord, "k", wideChar);
    for (_i4 = 0; _i4 < 10; _i4++) {
      _ch4 = _i4.toString();
      wideChar = String.fromCharCode(55349, 57294 + _i4);
      defineSymbol(math, main, mathord, _ch4, wideChar);
      defineSymbol(text, main, textord, _ch4, wideChar);
      wideChar = String.fromCharCode(55349, 57314 + _i4);
      defineSymbol(math, main, mathord, _ch4, wideChar);
      defineSymbol(text, main, textord, _ch4, wideChar);
      wideChar = String.fromCharCode(55349, 57324 + _i4);
      defineSymbol(math, main, mathord, _ch4, wideChar);
      defineSymbol(text, main, textord, _ch4, wideChar);
      wideChar = String.fromCharCode(55349, 57334 + _i4);
      defineSymbol(math, main, mathord, _ch4, wideChar);
      defineSymbol(text, main, textord, _ch4, wideChar);
    }
    extraLatin = "\xD0\xDE\xFE";
    for (_i5 = 0; _i5 < extraLatin.length; _i5++) {
      _ch5 = extraLatin.charAt(_i5);
      defineSymbol(math, main, mathord, _ch5, _ch5);
      defineSymbol(text, main, textord, _ch5, _ch5);
    }
    boldUpright = {
      mathClass: "mathbf",
      textClass: "textbf",
      font: "Main-Bold"
    };
    italic = {
      mathClass: "mathnormal",
      textClass: "textit",
      font: "Math-Italic"
    };
    boldItalic = {
      mathClass: "boldsymbol",
      textClass: "boldsymbol",
      font: "Main-BoldItalic"
    };
    script = {
      mathClass: "mathscr",
      textClass: "textscr",
      font: "Script-Regular"
    };
    noFont = {
      mathClass: "",
      textClass: "",
      font: ""
    };
    fraktur = {
      mathClass: "mathfrak",
      textClass: "textfrak",
      font: "Fraktur-Regular"
    };
    doubleStruck = {
      mathClass: "mathbb",
      textClass: "textbb",
      font: "AMS-Regular"
    };
    boldFraktur = {
      mathClass: "mathboldfrak",
      textClass: "textboldfrak",
      font: "Fraktur-Regular"
    };
    sansSerif = {
      mathClass: "mathsf",
      textClass: "textsf",
      font: "SansSerif-Regular"
    };
    boldSansSerif = {
      mathClass: "mathboldsf",
      textClass: "textboldsf",
      font: "SansSerif-Bold"
    };
    italicSansSerif = {
      mathClass: "mathitsf",
      textClass: "textitsf",
      font: "SansSerif-Italic"
    };
    monospace = {
      mathClass: "mathtt",
      textClass: "texttt",
      font: "Typewriter-Regular"
    };
    wideLatinLetterData = [
      boldUpright,
      boldUpright,
      // A-Z, a-z
      italic,
      italic,
      // A-Z, a-z
      boldItalic,
      boldItalic,
      // A-Z, a-z
      // Map fancy A-Z letters to script, not calligraphic.
      // This aligns with unicode-math and math fonts (except Cambria Math).
      script,
      noFont,
      // A-Z script, a-z — no font
      noFont,
      noFont,
      // A-Z bold script, a-z bold script — no font
      fraktur,
      fraktur,
      // A-Z, a-z
      doubleStruck,
      doubleStruck,
      // A-Z double-struck, k double-struck
      // Note that we are using a bold font, but font metrics for regular Fraktur.
      boldFraktur,
      boldFraktur,
      // A-Z, a-z
      sansSerif,
      sansSerif,
      // A-Z, a-z
      boldSansSerif,
      boldSansSerif,
      // A-Z, a-z
      italicSansSerif,
      italicSansSerif,
      // A-Z, a-z
      noFont,
      noFont,
      // A-Z bold italic sans, a-z bold italic sans - no font
      monospace,
      monospace
      // A-Z, a-z
    ];
    wideNumeralData = [
      boldUpright,
      // 0-9
      noFont,
      // 0-9 double-struck. No KaTeX font.
      sansSerif,
      // 0-9
      boldSansSerif,
      // 0-9
      monospace
      // 0-9
    ];
    wideCharacterFont = (wideChar2) => {
      var H = wideChar2.charCodeAt(0);
      var L2 = wideChar2.charCodeAt(1);
      var codePoint = (H - 55296) * 1024 + (L2 - 56320) + 65536;
      if (119808 <= codePoint && codePoint < 120484) {
        var i2 = Math.floor((codePoint - 119808) / 26);
        return wideLatinLetterData[i2];
      } else if (120782 <= codePoint && codePoint <= 120831) {
        var _i6 = Math.floor((codePoint - 120782) / 10);
        return wideNumeralData[_i6];
      } else if (codePoint === 120485 || codePoint === 120486) {
        return wideLatinLetterData[0];
      } else if (120486 < codePoint && codePoint < 120782) {
        return noFont;
      } else {
        throw new ParseError("Unsupported character: " + wideChar2);
      }
    };
    lookupSymbol = function lookupSymbol2(value, fontName, mode) {
      if (symbols[mode][value]) {
        var replacement = symbols[mode][value].replace;
        if (replacement) {
          value = replacement;
        }
      }
      return {
        value,
        metrics: getCharacterMetrics(value, fontName, mode)
      };
    };
    makeSymbol = function makeSymbol2(value, fontName, mode, options, classes) {
      var lookup = lookupSymbol(value, fontName, mode);
      var metrics = lookup.metrics;
      value = lookup.value;
      var symbolNode;
      if (metrics) {
        var italic2 = metrics.italic;
        if (mode === "text" || options && options.font === "mathit") {
          italic2 = 0;
        }
        symbolNode = new SymbolNode(value, metrics.height, metrics.depth, italic2, metrics.skew, metrics.width, classes);
      } else {
        typeof console !== "undefined" && console.warn("No character metrics " + ("for '" + value + "' in style '" + fontName + "' and mode '" + mode + "'"));
        symbolNode = new SymbolNode(value, 0, 0, 0, 0, 0, classes);
      }
      if (options) {
        symbolNode.maxFontSize = options.sizeMultiplier;
        if (options.style.isTight()) {
          symbolNode.classes.push("mtight");
        }
        var color = options.getColor();
        if (color) {
          symbolNode.style.color = color;
        }
      }
      return symbolNode;
    };
    mathsym = function mathsym2(value, mode, options, classes) {
      if (classes === void 0) {
        classes = [];
      }
      if (options.font === "boldsymbol" && lookupSymbol(value, "Main-Bold", mode).metrics) {
        return makeSymbol(value, "Main-Bold", mode, options, classes.concat(["mathbf"]));
      } else if (value === "\\" || symbols[mode][value].font === "main") {
        return makeSymbol(value, "Main-Regular", mode, options, classes);
      } else {
        return makeSymbol(value, "AMS-Regular", mode, options, classes.concat(["amsrm"]));
      }
    };
    boldSymbol = function boldSymbol2(value, mode, type) {
      if (type !== "textord" && lookupSymbol(value, "Math-BoldItalic", mode).metrics) {
        return {
          fontName: "Math-BoldItalic",
          fontClass: "boldsymbol"
        };
      } else {
        return {
          fontName: "Main-Bold",
          fontClass: "mathbf"
        };
      }
    };
    makeOrd = function makeOrd2(group, options, type) {
      var mode = group.mode;
      var text2 = group.text;
      var classes = ["mord"];
      var {
        font,
        fontFamily,
        fontWeight,
        fontShape
      } = options;
      var useFont = mode === "math" || mode === "text" && !!font;
      var fontOrFamily = useFont ? font : fontFamily;
      var wideFontName = "";
      var wideFontClass = "";
      if (text2.charCodeAt(0) === 55349) {
        var wideCharData = wideCharacterFont(text2);
        wideFontName = wideCharData.font;
        wideFontClass = wideCharData[mode + "Class"];
      }
      if (wideFontName) {
        return makeSymbol(text2, wideFontName, mode, options, classes.concat(wideFontClass));
      } else if (fontOrFamily) {
        var fontName;
        var fontClasses;
        if (fontOrFamily === "boldsymbol") {
          var fontData = boldSymbol(text2, mode, type);
          fontName = fontData.fontName;
          fontClasses = [fontData.fontClass];
        } else if (useFont) {
          fontName = fontMap[font].fontName;
          fontClasses = [font];
        } else {
          fontName = retrieveTextFontName(fontFamily, fontWeight, fontShape);
          fontClasses = [fontFamily, fontWeight, fontShape];
        }
        if (lookupSymbol(text2, fontName, mode).metrics) {
          return makeSymbol(text2, fontName, mode, options, classes.concat(fontClasses));
        } else if (ligatures.hasOwnProperty(text2) && fontName.slice(0, 10) === "Typewriter") {
          var parts = [];
          for (var i2 = 0; i2 < text2.length; i2++) {
            parts.push(makeSymbol(text2[i2], fontName, mode, options, classes.concat(fontClasses)));
          }
          return makeFragment(parts);
        }
      }
      if (type === "mathord") {
        return makeSymbol(text2, "Math-Italic", mode, options, classes.concat(["mathnormal"]));
      } else if (type === "textord") {
        var _font = symbols[mode][text2] && symbols[mode][text2].font;
        if (_font === "ams") {
          var _fontName = retrieveTextFontName("amsrm", fontWeight, fontShape);
          return makeSymbol(text2, _fontName, mode, options, classes.concat("amsrm", fontWeight, fontShape));
        } else if (_font === "main" || !_font) {
          var _fontName2 = retrieveTextFontName("textrm", fontWeight, fontShape);
          return makeSymbol(text2, _fontName2, mode, options, classes.concat(fontWeight, fontShape));
        } else {
          var _fontName3 = retrieveTextFontName(_font, fontWeight, fontShape);
          return makeSymbol(text2, _fontName3, mode, options, classes.concat(_fontName3, fontWeight, fontShape));
        }
      } else {
        throw new Error("unexpected type: " + type + " in makeOrd");
      }
    };
    canCombine = (prev, next) => {
      if (createClass(prev.classes) !== createClass(next.classes) || prev.skew !== next.skew || prev.maxFontSize !== next.maxFontSize || prev.italic !== 0 && prev.hasClass("mathnormal")) {
        return false;
      }
      if (prev.classes.length === 1) {
        var cls = prev.classes[0];
        if (cls === "mbin" || cls === "mord") {
          return false;
        }
      }
      for (var key2 of Object.keys(prev.style)) {
        if (prev.style[key2] !== next.style[key2]) {
          return false;
        }
      }
      for (var _key of Object.keys(next.style)) {
        if (prev.style[_key] !== next.style[_key]) {
          return false;
        }
      }
      return true;
    };
    tryCombineChars = (chars) => {
      for (var i2 = 0; i2 < chars.length - 1; i2++) {
        var prev = chars[i2];
        var next = chars[i2 + 1];
        if (prev instanceof SymbolNode && next instanceof SymbolNode && canCombine(prev, next)) {
          prev.text += next.text;
          prev.height = Math.max(prev.height, next.height);
          prev.depth = Math.max(prev.depth, next.depth);
          prev.italic = next.italic;
          chars.splice(i2 + 1, 1);
          i2--;
        }
      }
      return chars;
    };
    sizeElementFromChildren = function sizeElementFromChildren2(elem) {
      var height = 0;
      var depth = 0;
      var maxFontSize = 0;
      for (var i2 = 0; i2 < elem.children.length; i2++) {
        var child = elem.children[i2];
        if (child.height > height) {
          height = child.height;
        }
        if (child.depth > depth) {
          depth = child.depth;
        }
        if (child.maxFontSize > maxFontSize) {
          maxFontSize = child.maxFontSize;
        }
      }
      elem.height = height;
      elem.depth = depth;
      elem.maxFontSize = maxFontSize;
    };
    makeSpan = function makeSpan2(classes, children, options, style) {
      var span = new Span(classes, children, options, style);
      sizeElementFromChildren(span);
      return span;
    };
    makeSvgSpan = (classes, children, options, style) => new Span(classes, children, options, style);
    makeLineSpan = function makeLineSpan2(className, options, thickness) {
      var line = makeSpan([className], [], options);
      line.height = Math.max(thickness || options.fontMetrics().defaultRuleThickness, options.minRuleThickness);
      line.style.borderBottomWidth = makeEm(line.height);
      line.maxFontSize = 1;
      return line;
    };
    makeAnchor = function makeAnchor2(href, classes, children, options) {
      var anchor2 = new Anchor(href, classes, children, options);
      sizeElementFromChildren(anchor2);
      return anchor2;
    };
    makeFragment = function makeFragment2(children) {
      var fragment = new DocumentFragment(children);
      sizeElementFromChildren(fragment);
      return fragment;
    };
    wrapFragment = function wrapFragment2(group, options) {
      if (group instanceof DocumentFragment) {
        return makeSpan([], [group], options);
      }
      return group;
    };
    getVListChildrenAndDepth = function getVListChildrenAndDepth2(params) {
      if (params.positionType === "individualShift") {
        var oldChildren = params.children;
        var children = [oldChildren[0]];
        var _depth = -oldChildren[0].shift - oldChildren[0].elem.depth;
        var currPos = _depth;
        for (var i2 = 1; i2 < oldChildren.length; i2++) {
          var diff = -oldChildren[i2].shift - currPos - oldChildren[i2].elem.depth;
          var size = diff - (oldChildren[i2 - 1].elem.height + oldChildren[i2 - 1].elem.depth);
          currPos = currPos + diff;
          children.push({
            type: "kern",
            size
          });
          children.push(oldChildren[i2]);
        }
        return {
          children,
          depth: _depth
        };
      }
      var depth;
      if (params.positionType === "top") {
        var bottom = params.positionData;
        for (var _i6 = 0; _i6 < params.children.length; _i6++) {
          var child = params.children[_i6];
          bottom -= child.type === "kern" ? child.size : child.elem.height + child.elem.depth;
        }
        depth = bottom;
      } else if (params.positionType === "bottom") {
        depth = -params.positionData;
      } else {
        var firstChild = params.children[0];
        if (firstChild.type !== "elem") {
          throw new Error('First child must have type "elem".');
        }
        if (params.positionType === "shift") {
          depth = -firstChild.elem.depth - params.positionData;
        } else if (params.positionType === "firstBaseline") {
          depth = -firstChild.elem.depth;
        } else {
          throw new Error("Invalid positionType " + params.positionType + ".");
        }
      }
      return {
        children: params.children,
        depth
      };
    };
    makeVList = function makeVList2(params, options) {
      var {
        children,
        depth
      } = getVListChildrenAndDepth(params);
      var pstrutSize = 0;
      for (var i2 = 0; i2 < children.length; i2++) {
        var child = children[i2];
        if (child.type === "elem") {
          var elem = child.elem;
          pstrutSize = Math.max(pstrutSize, elem.maxFontSize, elem.height);
        }
      }
      pstrutSize += 2;
      var pstrut = makeSpan(["pstrut"], []);
      pstrut.style.height = makeEm(pstrutSize);
      var realChildren = [];
      var minPos = depth;
      var maxPos = depth;
      var currPos = depth;
      for (var _i22 = 0; _i22 < children.length; _i22++) {
        var _child = children[_i22];
        if (_child.type === "kern") {
          currPos += _child.size;
        } else {
          var _elem = _child.elem;
          var classes = _child.wrapperClasses || [];
          var style = _child.wrapperStyle || {};
          var childWrap = makeSpan(classes, [pstrut, _elem], void 0, style);
          childWrap.style.top = makeEm(-pstrutSize - currPos - _elem.depth);
          if (_child.marginLeft) {
            childWrap.style.marginLeft = _child.marginLeft;
          }
          if (_child.marginRight) {
            childWrap.style.marginRight = _child.marginRight;
          }
          realChildren.push(childWrap);
          currPos += _elem.height + _elem.depth;
        }
        minPos = Math.min(minPos, currPos);
        maxPos = Math.max(maxPos, currPos);
      }
      var vlist = makeSpan(["vlist"], realChildren);
      vlist.style.height = makeEm(maxPos);
      var rows;
      if (minPos < 0) {
        var emptySpan = makeSpan([], []);
        var depthStrut = makeSpan(["vlist"], [emptySpan]);
        depthStrut.style.height = makeEm(-minPos);
        var topStrut = makeSpan(["vlist-s"], [new SymbolNode("\u200B")]);
        rows = [makeSpan(["vlist-r"], [vlist, topStrut]), makeSpan(["vlist-r"], [depthStrut])];
      } else {
        rows = [makeSpan(["vlist-r"], [vlist])];
      }
      var vtable = makeSpan(["vlist-t"], rows);
      if (rows.length === 2) {
        vtable.classes.push("vlist-t2");
      }
      vtable.height = maxPos;
      vtable.depth = -minPos;
      return vtable;
    };
    makeGlue = (measurement, options) => {
      var rule = makeSpan(["mspace"], [], options);
      var size = calculateSize(measurement, options);
      rule.style.marginRight = makeEm(size);
      return rule;
    };
    retrieveTextFontName = (fontFamily, fontWeight, fontShape) => {
      var baseFontName;
      var fontStylesName;
      switch (fontFamily) {
        case "amsrm":
          baseFontName = "AMS";
          break;
        case "textrm":
          baseFontName = "Main";
          break;
        case "textsf":
          baseFontName = "SansSerif";
          break;
        case "texttt":
          baseFontName = "Typewriter";
          break;
        default:
          baseFontName = fontFamily;
      }
      if (fontWeight === "textbf" && fontShape === "textit") {
        fontStylesName = "BoldItalic";
      } else if (fontWeight === "textbf") {
        fontStylesName = "Bold";
      } else if (fontShape === "textit") {
        fontStylesName = "Italic";
      } else {
        fontStylesName = "Regular";
      }
      return baseFontName + "-" + fontStylesName;
    };
    fontMap = {
      // styles
      "mathbf": {
        variant: "bold",
        fontName: "Main-Bold"
      },
      "mathrm": {
        variant: "normal",
        fontName: "Main-Regular"
      },
      "textit": {
        variant: "italic",
        fontName: "Main-Italic"
      },
      "mathit": {
        variant: "italic",
        fontName: "Main-Italic"
      },
      "mathnormal": {
        variant: "italic",
        fontName: "Math-Italic"
      },
      "mathsfit": {
        variant: "sans-serif-italic",
        fontName: "SansSerif-Italic"
      },
      // "boldsymbol" is missing because they require the use of multiple fonts:
      // Math-BoldItalic and Main-Bold.  This is handled by a special case in
      // makeOrd which ends up calling boldsymbol.
      // families
      "mathbb": {
        variant: "double-struck",
        fontName: "AMS-Regular"
      },
      "mathcal": {
        variant: "script",
        fontName: "Caligraphic-Regular"
      },
      "mathfrak": {
        variant: "fraktur",
        fontName: "Fraktur-Regular"
      },
      "mathscr": {
        variant: "script",
        fontName: "Script-Regular"
      },
      "mathsf": {
        variant: "sans-serif",
        fontName: "SansSerif-Regular"
      },
      "mathtt": {
        variant: "monospace",
        fontName: "Typewriter-Regular"
      }
    };
    svgData = {
      //   path, width, height
      vec: ["vec", 0.471, 0.714],
      // values from the font glyph
      oiintSize1: ["oiintSize1", 0.957, 0.499],
      // oval to overlay the integrand
      oiintSize2: ["oiintSize2", 1.472, 0.659],
      oiiintSize1: ["oiiintSize1", 1.304, 0.499],
      oiiintSize2: ["oiiintSize2", 1.98, 0.659]
    };
    staticSvg = function staticSvg2(value, options) {
      var [pathName, width, height] = svgData[value];
      var path2 = new PathNode(pathName);
      var svgNode2 = new SvgNode([path2], {
        "width": makeEm(width),
        "height": makeEm(height),
        // Override CSS rule `.katex svg { width: 100% }`
        "style": "width:" + makeEm(width),
        "viewBox": "0 0 " + 1e3 * width + " " + 1e3 * height,
        "preserveAspectRatio": "xMinYMin"
      });
      var span = makeSvgSpan(["overlay"], [svgNode2], options);
      span.height = height;
      span.style.height = makeEm(height);
      span.style.width = makeEm(width);
      return span;
    };
    thinspace = {
      number: 3,
      unit: "mu"
    };
    mediumspace = {
      number: 4,
      unit: "mu"
    };
    thickspace = {
      number: 5,
      unit: "mu"
    };
    spacings = {
      mord: {
        mop: thinspace,
        mbin: mediumspace,
        mrel: thickspace,
        minner: thinspace
      },
      mop: {
        mord: thinspace,
        mop: thinspace,
        mrel: thickspace,
        minner: thinspace
      },
      mbin: {
        mord: mediumspace,
        mop: mediumspace,
        mopen: mediumspace,
        minner: mediumspace
      },
      mrel: {
        mord: thickspace,
        mop: thickspace,
        mopen: thickspace,
        minner: thickspace
      },
      mopen: {},
      mclose: {
        mop: thinspace,
        mbin: mediumspace,
        mrel: thickspace,
        minner: thinspace
      },
      mpunct: {
        mord: thinspace,
        mop: thinspace,
        mrel: thickspace,
        mopen: thinspace,
        mclose: thinspace,
        mpunct: thinspace,
        minner: thinspace
      },
      minner: {
        mord: thinspace,
        mop: thinspace,
        mbin: mediumspace,
        mrel: thickspace,
        mopen: thinspace,
        mpunct: thinspace,
        minner: thinspace
      }
    };
    tightSpacings = {
      mord: {
        mop: thinspace
      },
      mop: {
        mord: thinspace,
        mop: thinspace
      },
      mbin: {},
      mrel: {},
      mopen: {},
      mclose: {
        mop: thinspace
      },
      mpunct: {},
      minner: {
        mop: thinspace
      }
    };
    _functions = {};
    _htmlGroupBuilders = {};
    _mathmlGroupBuilders = {};
    normalizeArgument = function normalizeArgument2(arg) {
      return arg.type === "ordgroup" && arg.body.length === 1 ? arg.body[0] : arg;
    };
    ordargument = function ordargument2(arg) {
      return arg.type === "ordgroup" ? arg.body : [arg];
    };
    binLeftCanceller = /* @__PURE__ */ new Set(["leftmost", "mbin", "mopen", "mrel", "mop", "mpunct"]);
    binRightCanceller = /* @__PURE__ */ new Set(["rightmost", "mrel", "mclose", "mpunct"]);
    styleMap$1 = {
      "display": Style$1.DISPLAY,
      "text": Style$1.TEXT,
      "script": Style$1.SCRIPT,
      "scriptscript": Style$1.SCRIPTSCRIPT
    };
    DomEnum = {
      mord: "mord",
      mop: "mop",
      mbin: "mbin",
      mrel: "mrel",
      mopen: "mopen",
      mclose: "mclose",
      mpunct: "mpunct",
      minner: "minner"
    };
    buildExpression$1 = function buildExpression(expression, options, isRealGroup, surrounding) {
      if (surrounding === void 0) {
        surrounding = [null, null];
      }
      var groups = [];
      for (var i2 = 0; i2 < expression.length; i2++) {
        var output = buildGroup$1(expression[i2], options);
        if (output instanceof DocumentFragment) {
          var children = output.children;
          groups.push(...children);
        } else {
          groups.push(output);
        }
      }
      tryCombineChars(groups);
      if (!isRealGroup) {
        return groups;
      }
      var glueOptions = options;
      if (expression.length === 1) {
        var node2 = expression[0];
        if (node2.type === "sizing") {
          glueOptions = options.havingSize(node2.size);
        } else if (node2.type === "styling") {
          glueOptions = options.havingStyle(styleMap$1[node2.style]);
        }
      }
      var dummyPrev = makeSpan([surrounding[0] || "leftmost"], [], options);
      var dummyNext = makeSpan([surrounding[1] || "rightmost"], [], options);
      var isRoot = isRealGroup === "root";
      _traverseNonSpaceNodes(groups, (node3, prev) => {
        var prevType = prev.classes[0];
        var type = node3.classes[0];
        if (prevType === "mbin" && binRightCanceller.has(type)) {
          prev.classes[0] = "mord";
        } else if (type === "mbin" && binLeftCanceller.has(prevType)) {
          node3.classes[0] = "mord";
        }
      }, {
        node: dummyPrev
      }, dummyNext, isRoot);
      _traverseNonSpaceNodes(groups, (node3, prev) => {
        var _tightSpacings$prevTy, _spacings$prevType;
        var prevType = getTypeOfDomTree(prev);
        var type = getTypeOfDomTree(node3);
        var space = prevType && type ? node3.hasClass("mtight") ? (_tightSpacings$prevTy = tightSpacings[prevType]) == null ? void 0 : _tightSpacings$prevTy[type] : (_spacings$prevType = spacings[prevType]) == null ? void 0 : _spacings$prevType[type] : null;
        if (space) {
          return makeGlue(space, glueOptions);
        }
      }, {
        node: dummyPrev
      }, dummyNext, isRoot);
      return groups;
    };
    _traverseNonSpaceNodes = function traverseNonSpaceNodes(nodes, callback, prev, next, isRoot) {
      if (next) {
        nodes.push(next);
      }
      var i2 = 0;
      for (; i2 < nodes.length; i2++) {
        var node2 = nodes[i2];
        var partialGroup = checkPartialGroup(node2);
        if (partialGroup) {
          _traverseNonSpaceNodes(partialGroup.children, callback, prev, null, isRoot);
          continue;
        }
        var nonspace = !node2.hasClass("mspace");
        if (nonspace) {
          var result = callback(node2, prev.node);
          if (result) {
            if (prev.insertAfter) {
              prev.insertAfter(result);
            } else {
              nodes.unshift(result);
              i2++;
            }
          }
        }
        if (nonspace) {
          prev.node = node2;
        } else if (isRoot && node2.hasClass("newline")) {
          prev.node = makeSpan(["leftmost"]);
        }
        prev.insertAfter = /* @__PURE__ */ ((index) => (n) => {
          nodes.splice(index + 1, 0, n);
          i2++;
        })(i2);
      }
      if (next) {
        nodes.pop();
      }
    };
    checkPartialGroup = function checkPartialGroup2(node2) {
      if (node2 instanceof DocumentFragment || node2 instanceof Anchor || node2 instanceof Span && node2.hasClass("enclosing")) {
        return node2;
      }
      return null;
    };
    _getOutermostNode = function getOutermostNode(node2, side) {
      var partialGroup = checkPartialGroup(node2);
      if (partialGroup) {
        var children = partialGroup.children;
        if (children.length) {
          if (side === "right") {
            return _getOutermostNode(children[children.length - 1], "right");
          } else if (side === "left") {
            return _getOutermostNode(children[0], "left");
          }
        }
      }
      return node2;
    };
    getTypeOfDomTree = function getTypeOfDomTree2(node2, side) {
      if (!node2) {
        return null;
      }
      if (side) {
        node2 = _getOutermostNode(node2, side);
      }
      var className = node2.classes[0];
      return DomEnum[className] || null;
    };
    makeNullDelimiter = function makeNullDelimiter2(options, classes) {
      var moreClasses = ["nulldelimiter"].concat(options.baseSizingClasses());
      return makeSpan(classes.concat(moreClasses));
    };
    buildGroup$1 = function buildGroup(group, options, baseOptions) {
      if (!group) {
        return makeSpan();
      }
      if (_htmlGroupBuilders[group.type]) {
        var groupNode = _htmlGroupBuilders[group.type](group, options);
        if (baseOptions && options.size !== baseOptions.size) {
          groupNode = makeSpan(options.sizingClasses(baseOptions), [groupNode], options);
          var multiplier = options.sizeMultiplier / baseOptions.sizeMultiplier;
          groupNode.height *= multiplier;
          groupNode.depth *= multiplier;
        }
        return groupNode;
      } else {
        throw new ParseError("Got group of unknown type: '" + group.type + "'");
      }
    };
    MathNode = class {
      constructor(type, children, classes) {
        this.type = void 0;
        this.attributes = void 0;
        this.children = void 0;
        this.classes = void 0;
        this.type = type;
        this.attributes = {};
        this.children = children || [];
        this.classes = classes || [];
      }
      /**
       * Sets an attribute on a MathML node. MathML depends on attributes to convey a
       * semantic content, so this is used heavily.
       */
      setAttribute(name, value) {
        this.attributes[name] = value;
      }
      /**
       * Gets an attribute on a MathML node.
       */
      getAttribute(name) {
        return this.attributes[name];
      }
      /**
       * Converts the math node into a MathML-namespaced DOM element.
       */
      toNode() {
        var node2 = document.createElementNS("http://www.w3.org/1998/Math/MathML", this.type);
        for (var attr in this.attributes) {
          if (Object.prototype.hasOwnProperty.call(this.attributes, attr)) {
            node2.setAttribute(attr, this.attributes[attr]);
          }
        }
        if (this.classes.length > 0) {
          node2.className = createClass(this.classes);
        }
        for (var i2 = 0; i2 < this.children.length; i2++) {
          if (this.children[i2] instanceof TextNode && this.children[i2 + 1] instanceof TextNode) {
            var text2 = this.children[i2].toText() + this.children[++i2].toText();
            while (this.children[i2 + 1] instanceof TextNode) {
              text2 += this.children[++i2].toText();
            }
            node2.appendChild(new TextNode(text2).toNode());
          } else {
            node2.appendChild(this.children[i2].toNode());
          }
        }
        return node2;
      }
      /**
       * Converts the math node into an HTML markup string.
       */
      toMarkup() {
        var markup = "<" + this.type;
        for (var attr in this.attributes) {
          if (Object.prototype.hasOwnProperty.call(this.attributes, attr)) {
            markup += " " + attr + '="';
            markup += escape(this.attributes[attr]);
            markup += '"';
          }
        }
        if (this.classes.length > 0) {
          markup += ' class ="' + escape(createClass(this.classes)) + '"';
        }
        markup += ">";
        for (var i2 = 0; i2 < this.children.length; i2++) {
          markup += this.children[i2].toMarkup();
        }
        markup += "</" + this.type + ">";
        return markup;
      }
      /**
       * Converts the math node into a string, similar to innerText, but escaped.
       */
      toText() {
        return this.children.map((child) => child.toText()).join("");
      }
    };
    TextNode = class {
      constructor(text2) {
        this.text = void 0;
        this.text = text2;
      }
      /**
       * Converts the text node into a DOM text node.
       */
      toNode() {
        return document.createTextNode(this.text);
      }
      /**
       * Converts the text node into escaped HTML markup
       * (representing the text itself).
       */
      toMarkup() {
        return escape(this.toText());
      }
      /**
       * Converts the text node into a string
       * (representing the text itself).
       */
      toText() {
        return this.text;
      }
    };
    SpaceNode = class {
      /**
       * Create a Space node with width given in CSS ems.
       */
      constructor(width) {
        this.width = void 0;
        this.character = void 0;
        this.width = width;
        if (width >= 0.05555 && width <= 0.05556) {
          this.character = "\u200A";
        } else if (width >= 0.1666 && width <= 0.1667) {
          this.character = "\u2009";
        } else if (width >= 0.2222 && width <= 0.2223) {
          this.character = "\u2005";
        } else if (width >= 0.2777 && width <= 0.2778) {
          this.character = "\u2005\u200A";
        } else if (width >= -0.05556 && width <= -0.05555) {
          this.character = "\u200A\u2063";
        } else if (width >= -0.1667 && width <= -0.1666) {
          this.character = "\u2009\u2063";
        } else if (width >= -0.2223 && width <= -0.2222) {
          this.character = "\u205F\u2063";
        } else if (width >= -0.2778 && width <= -0.2777) {
          this.character = "\u2005\u2063";
        } else {
          this.character = null;
        }
      }
      /**
       * Converts the math node into a MathML-namespaced DOM element.
       */
      toNode() {
        if (this.character) {
          return document.createTextNode(this.character);
        } else {
          var node2 = document.createElementNS("http://www.w3.org/1998/Math/MathML", "mspace");
          node2.setAttribute("width", makeEm(this.width));
          return node2;
        }
      }
      /**
       * Converts the math node into an HTML markup string.
       */
      toMarkup() {
        if (this.character) {
          return "<mtext>" + this.character + "</mtext>";
        } else {
          return '<mspace width="' + makeEm(this.width) + '"/>';
        }
      }
      /**
       * Converts the math node into a string, similar to innerText.
       */
      toText() {
        if (this.character) {
          return this.character;
        } else {
          return " ";
        }
      }
    };
    noVariantSymbols = /* @__PURE__ */ new Set(["\\imath", "\\jmath"]);
    rowLikeTypes = /* @__PURE__ */ new Set(["mrow", "mtable"]);
    makeText = function makeText2(text2, mode, options) {
      if (symbols[mode][text2] && symbols[mode][text2].replace && text2.charCodeAt(0) !== 55349 && !(ligatures.hasOwnProperty(text2) && options && (options.fontFamily && options.fontFamily.slice(4, 6) === "tt" || options.font && options.font.slice(4, 6) === "tt"))) {
        text2 = symbols[mode][text2].replace;
      }
      return new TextNode(text2);
    };
    makeRow = function makeRow2(body) {
      if (body.length === 1) {
        return body[0];
      } else {
        return new MathNode("mrow", body);
      }
    };
    mathFontVariants = {
      mathit: "italic",
      boldsymbol: (group) => group.type === "textord" ? "bold" : "bold-italic",
      mathbf: "bold",
      mathbb: "double-struck",
      mathsfit: "sans-serif-italic",
      mathfrak: "fraktur",
      mathscr: "script",
      mathcal: "script",
      mathsf: "sans-serif",
      mathtt: "monospace"
    };
    getVariant = (group, options) => {
      if (group.mode === "text") {
        if (options.fontFamily === "texttt") {
          return "monospace";
        } else if (options.fontFamily === "textsf") {
          if (options.fontShape === "textit" && options.fontWeight === "textbf") {
            return "sans-serif-bold-italic";
          } else if (options.fontShape === "textit") {
            return "sans-serif-italic";
          } else if (options.fontWeight === "textbf") {
            return "bold-sans-serif";
          } else {
            return "sans-serif";
          }
        } else if (options.fontShape === "textit" && options.fontWeight === "textbf") {
          return "bold-italic";
        } else if (options.fontShape === "textit") {
          return "italic";
        } else if (options.fontWeight === "textbf") {
          return "bold";
        }
      }
      var font = options.font;
      if (!font || font === "mathnormal") {
        return null;
      }
      var mode = group.mode;
      var mathVariant = mathFontVariants[font];
      if (mathVariant) {
        return typeof mathVariant === "function" ? mathVariant(group) : mathVariant;
      }
      var text2 = group.text;
      if (noVariantSymbols.has(text2)) {
        return null;
      }
      if (symbols[mode][text2]) {
        var replacement = symbols[mode][text2].replace;
        if (replacement) {
          text2 = replacement;
        }
      }
      var fontName = fontMap[font].fontName;
      if (getCharacterMetrics(text2, fontName, mode)) {
        return fontMap[font].variant;
      }
      return null;
    };
    buildExpression2 = function buildExpression3(expression, options, isOrdgroup) {
      if (expression.length === 1) {
        var group = buildGroup2(expression[0], options);
        if (isOrdgroup && group instanceof MathNode && group.type === "mo") {
          group.setAttribute("lspace", "0em");
          group.setAttribute("rspace", "0em");
        }
        return [group];
      }
      var groups = [];
      var lastGroup;
      for (var i2 = 0; i2 < expression.length; i2++) {
        var _group = buildGroup2(expression[i2], options);
        if (_group instanceof MathNode && lastGroup instanceof MathNode) {
          if (_group.type === "mtext" && lastGroup.type === "mtext" && _group.getAttribute("mathvariant") === lastGroup.getAttribute("mathvariant")) {
            lastGroup.children.push(..._group.children);
            continue;
          } else if (_group.type === "mn" && lastGroup.type === "mn") {
            lastGroup.children.push(..._group.children);
            continue;
          } else if (isNumberPunctuation(_group) && lastGroup.type === "mn") {
            lastGroup.children.push(..._group.children);
            continue;
          } else if (_group.type === "mn" && isNumberPunctuation(lastGroup)) {
            _group.children = [...lastGroup.children, ..._group.children];
            groups.pop();
          } else if ((_group.type === "msup" || _group.type === "msub") && _group.children.length >= 1 && (lastGroup.type === "mn" || isNumberPunctuation(lastGroup))) {
            var base = _group.children[0];
            if (base instanceof MathNode && base.type === "mn") {
              base.children = [...lastGroup.children, ...base.children];
              groups.pop();
            }
          } else if (lastGroup.type === "mi" && lastGroup.children.length === 1) {
            var lastChild = lastGroup.children[0];
            if (lastChild instanceof TextNode && lastChild.text === "\u0338" && (_group.type === "mo" || _group.type === "mi" || _group.type === "mn")) {
              var child = _group.children[0];
              if (child instanceof TextNode && child.text.length > 0) {
                child.text = child.text.slice(0, 1) + "\u0338" + child.text.slice(1);
                groups.pop();
              }
            }
          }
        }
        groups.push(_group);
        lastGroup = _group;
      }
      return groups;
    };
    buildExpressionRow = function buildExpressionRow2(expression, options, isOrdgroup) {
      return makeRow(buildExpression2(expression, options, isOrdgroup));
    };
    buildGroup2 = function buildGroup3(group, options) {
      if (!group) {
        return new MathNode("mrow");
      }
      if (_mathmlGroupBuilders[group.type]) {
        return _mathmlGroupBuilders[group.type](group, options);
      } else {
        throw new ParseError("Got group of unknown type: '" + group.type + "'");
      }
    };
    sizeStyleMap = [
      // Each element contains [textsize, scriptsize, scriptscriptsize].
      // The size mappings are taken from TeX with \normalsize=10pt.
      [1, 1, 1],
      // size1: [5, 5, 5]              \tiny
      [2, 1, 1],
      // size2: [6, 5, 5]
      [3, 1, 1],
      // size3: [7, 5, 5]              \scriptsize
      [4, 2, 1],
      // size4: [8, 6, 5]              \footnotesize
      [5, 2, 1],
      // size5: [9, 6, 5]              \small
      [6, 3, 1],
      // size6: [10, 7, 5]             \normalsize
      [7, 4, 2],
      // size7: [12, 8, 6]             \large
      [8, 6, 3],
      // size8: [14.4, 10, 7]          \Large
      [9, 7, 6],
      // size9: [17.28, 12, 10]        \LARGE
      [10, 8, 7],
      // size10: [20.74, 14.4, 12]     \huge
      [11, 10, 9]
      // size11: [24.88, 20.74, 17.28] \HUGE
    ];
    sizeMultipliers = [
      // fontMetrics.js:getGlobalMetrics also uses size indexes, so if
      // you change size indexes, change that function.
      0.5,
      0.6,
      0.7,
      0.8,
      0.9,
      1,
      1.2,
      1.44,
      1.728,
      2.074,
      2.488
    ];
    sizeAtStyle = function sizeAtStyle2(size, style) {
      return style.size < 2 ? size : sizeStyleMap[size - 1][style.size - 1];
    };
    Options = class _Options {
      constructor(data) {
        this.style = void 0;
        this.color = void 0;
        this.size = void 0;
        this.textSize = void 0;
        this.phantom = void 0;
        this.font = void 0;
        this.fontFamily = void 0;
        this.fontWeight = void 0;
        this.fontShape = void 0;
        this.sizeMultiplier = void 0;
        this.maxSize = void 0;
        this.minRuleThickness = void 0;
        this._fontMetrics = void 0;
        this.style = data.style;
        this.color = data.color;
        this.size = data.size || _Options.BASESIZE;
        this.textSize = data.textSize || this.size;
        this.phantom = !!data.phantom;
        this.font = data.font || "";
        this.fontFamily = data.fontFamily || "";
        this.fontWeight = data.fontWeight || "";
        this.fontShape = data.fontShape || "";
        this.sizeMultiplier = sizeMultipliers[this.size - 1];
        this.maxSize = data.maxSize;
        this.minRuleThickness = data.minRuleThickness;
        this._fontMetrics = void 0;
      }
      /**
       * Returns a new options object with the same properties as "this".  Properties
       * from "extension" will be copied to the new options object.
       */
      extend(extension) {
        var data = {
          style: this.style,
          size: this.size,
          textSize: this.textSize,
          color: this.color,
          phantom: this.phantom,
          font: this.font,
          fontFamily: this.fontFamily,
          fontWeight: this.fontWeight,
          fontShape: this.fontShape,
          maxSize: this.maxSize,
          minRuleThickness: this.minRuleThickness
        };
        Object.assign(data, extension);
        return new _Options(data);
      }
      /**
       * Return an options object with the given style. If `this.style === style`,
       * returns `this`.
       */
      havingStyle(style) {
        if (this.style === style) {
          return this;
        } else {
          return this.extend({
            style,
            size: sizeAtStyle(this.textSize, style)
          });
        }
      }
      /**
       * Return an options object with a cramped version of the current style. If
       * the current style is cramped, returns `this`.
       */
      havingCrampedStyle() {
        return this.havingStyle(this.style.cramp());
      }
      /**
       * Return an options object with the given size and in at least `\textstyle`.
       * Returns `this` if appropriate.
       */
      havingSize(size) {
        if (this.size === size && this.textSize === size) {
          return this;
        } else {
          return this.extend({
            style: this.style.text(),
            size,
            textSize: size,
            sizeMultiplier: sizeMultipliers[size - 1]
          });
        }
      }
      /**
       * Like `this.havingSize(BASESIZE).havingStyle(style)`. If `style` is omitted,
       * changes to at least `\textstyle`.
       */
      havingBaseStyle(style) {
        style = style || this.style.text();
        var wantSize = sizeAtStyle(_Options.BASESIZE, style);
        if (this.size === wantSize && this.textSize === _Options.BASESIZE && this.style === style) {
          return this;
        } else {
          return this.extend({
            style,
            size: wantSize
          });
        }
      }
      /**
       * Remove the effect of sizing changes such as \Huge.
       * Keep the effect of the current style, such as \scriptstyle.
       */
      havingBaseSizing() {
        var size;
        switch (this.style.id) {
          case 4:
          case 5:
            size = 3;
            break;
          case 6:
          case 7:
            size = 1;
            break;
          default:
            size = 6;
        }
        return this.extend({
          style: this.style.text(),
          size
        });
      }
      /**
       * Create a new options object with the given color.
       */
      withColor(color) {
        return this.extend({
          color
        });
      }
      /**
       * Create a new options object with "phantom" set to true.
       */
      withPhantom() {
        return this.extend({
          phantom: true
        });
      }
      /**
       * Creates a new options object with the given math font or old text font.
       * @type {[type]}
       */
      withFont(font) {
        return this.extend({
          font
        });
      }
      /**
       * Create a new options objects with the given fontFamily.
       */
      withTextFontFamily(fontFamily) {
        return this.extend({
          fontFamily,
          font: ""
        });
      }
      /**
       * Creates a new options object with the given font weight
       */
      withTextFontWeight(fontWeight) {
        return this.extend({
          fontWeight,
          font: ""
        });
      }
      /**
       * Creates a new options object with the given font weight
       */
      withTextFontShape(fontShape) {
        return this.extend({
          fontShape,
          font: ""
        });
      }
      /**
       * Return the CSS sizing classes required to switch from enclosing options
       * `oldOptions` to `this`. Returns an array of classes.
       */
      sizingClasses(oldOptions) {
        if (oldOptions.size !== this.size) {
          return ["sizing", "reset-size" + oldOptions.size, "size" + this.size];
        } else {
          return [];
        }
      }
      /**
       * Return the CSS sizing classes required to switch to the base size. Like
       * `this.havingSize(BASESIZE).sizingClasses(this)`.
       */
      baseSizingClasses() {
        if (this.size !== _Options.BASESIZE) {
          return ["sizing", "reset-size" + this.size, "size" + _Options.BASESIZE];
        } else {
          return [];
        }
      }
      /**
       * Return the font metrics for this size.
       */
      fontMetrics() {
        if (!this._fontMetrics) {
          this._fontMetrics = getGlobalMetrics(this.size);
        }
        return this._fontMetrics;
      }
      /**
       * Gets the CSS color of the current options object
       */
      getColor() {
        if (this.phantom) {
          return "transparent";
        } else {
          return this.color;
        }
      }
    };
    Options.BASESIZE = 6;
    optionsFromSettings = function optionsFromSettings2(settings2) {
      return new Options({
        style: settings2.displayMode ? Style$1.DISPLAY : Style$1.TEXT,
        maxSize: settings2.maxSize,
        minRuleThickness: settings2.minRuleThickness
      });
    };
    displayWrap = function displayWrap2(node2, settings2) {
      if (settings2.displayMode) {
        var classes = ["katex-display"];
        if (settings2.leqno) {
          classes.push("leqno");
        }
        if (settings2.fleqn) {
          classes.push("fleqn");
        }
        node2 = makeSpan(classes, [node2]);
      }
      return node2;
    };
    buildTree = function buildTree2(tree, expression, settings2) {
      var options = optionsFromSettings(settings2);
      var katexNode;
      if (settings2.output === "mathml") {
        return buildMathML(tree, expression, options, settings2.displayMode, true);
      } else if (settings2.output === "html") {
        var htmlNode = buildHTML(tree, options);
        katexNode = makeSpan(["katex"], [htmlNode]);
      } else {
        var mathMLNode = buildMathML(tree, expression, options, settings2.displayMode, false);
        var _htmlNode = buildHTML(tree, options);
        katexNode = makeSpan(["katex"], [mathMLNode, _htmlNode]);
      }
      return displayWrap(katexNode, settings2);
    };
    buildHTMLTree = function buildHTMLTree2(tree, expression, settings2) {
      var options = optionsFromSettings(settings2);
      var htmlNode = buildHTML(tree, options);
      var katexNode = makeSpan(["katex"], [htmlNode]);
      return displayWrap(katexNode, settings2);
    };
    stretchyCodePoint = {
      widehat: "^",
      widecheck: "\u02C7",
      widetilde: "~",
      utilde: "~",
      overleftarrow: "\u2190",
      underleftarrow: "\u2190",
      xleftarrow: "\u2190",
      overrightarrow: "\u2192",
      underrightarrow: "\u2192",
      xrightarrow: "\u2192",
      underbrace: "\u23DF",
      overbrace: "\u23DE",
      underbracket: "\u23B5",
      overbracket: "\u23B4",
      overgroup: "\u23E0",
      undergroup: "\u23E1",
      overleftrightarrow: "\u2194",
      underleftrightarrow: "\u2194",
      xleftrightarrow: "\u2194",
      Overrightarrow: "\u21D2",
      xRightarrow: "\u21D2",
      overleftharpoon: "\u21BC",
      xleftharpoonup: "\u21BC",
      overrightharpoon: "\u21C0",
      xrightharpoonup: "\u21C0",
      xLeftarrow: "\u21D0",
      xLeftrightarrow: "\u21D4",
      xhookleftarrow: "\u21A9",
      xhookrightarrow: "\u21AA",
      xmapsto: "\u21A6",
      xrightharpoondown: "\u21C1",
      xleftharpoondown: "\u21BD",
      xrightleftharpoons: "\u21CC",
      xleftrightharpoons: "\u21CB",
      xtwoheadleftarrow: "\u219E",
      xtwoheadrightarrow: "\u21A0",
      xlongequal: "=",
      xtofrom: "\u21C4",
      xrightleftarrows: "\u21C4",
      xrightequilibrium: "\u21CC",
      // Not a perfect match.
      xleftequilibrium: "\u21CB",
      // None better available.
      "\\cdrightarrow": "\u2192",
      "\\cdleftarrow": "\u2190",
      "\\cdlongequal": "="
    };
    stretchyMathML = function stretchyMathML2(label) {
      var node2 = new MathNode("mo", [new TextNode(stretchyCodePoint[label.replace(/^\\/, "")])]);
      node2.setAttribute("stretchy", "true");
      return node2;
    };
    katexImagesData = {
      //   path(s), minWidth, height, align
      overrightarrow: [["rightarrow"], 0.888, 522, "xMaxYMin"],
      overleftarrow: [["leftarrow"], 0.888, 522, "xMinYMin"],
      underrightarrow: [["rightarrow"], 0.888, 522, "xMaxYMin"],
      underleftarrow: [["leftarrow"], 0.888, 522, "xMinYMin"],
      xrightarrow: [["rightarrow"], 1.469, 522, "xMaxYMin"],
      "\\cdrightarrow": [["rightarrow"], 3, 522, "xMaxYMin"],
      // CD minwwidth2.5pc
      xleftarrow: [["leftarrow"], 1.469, 522, "xMinYMin"],
      "\\cdleftarrow": [["leftarrow"], 3, 522, "xMinYMin"],
      Overrightarrow: [["doublerightarrow"], 0.888, 560, "xMaxYMin"],
      xRightarrow: [["doublerightarrow"], 1.526, 560, "xMaxYMin"],
      xLeftarrow: [["doubleleftarrow"], 1.526, 560, "xMinYMin"],
      overleftharpoon: [["leftharpoon"], 0.888, 522, "xMinYMin"],
      xleftharpoonup: [["leftharpoon"], 0.888, 522, "xMinYMin"],
      xleftharpoondown: [["leftharpoondown"], 0.888, 522, "xMinYMin"],
      overrightharpoon: [["rightharpoon"], 0.888, 522, "xMaxYMin"],
      xrightharpoonup: [["rightharpoon"], 0.888, 522, "xMaxYMin"],
      xrightharpoondown: [["rightharpoondown"], 0.888, 522, "xMaxYMin"],
      xlongequal: [["longequal"], 0.888, 334, "xMinYMin"],
      "\\cdlongequal": [["longequal"], 3, 334, "xMinYMin"],
      xtwoheadleftarrow: [["twoheadleftarrow"], 0.888, 334, "xMinYMin"],
      xtwoheadrightarrow: [["twoheadrightarrow"], 0.888, 334, "xMaxYMin"],
      overleftrightarrow: [["leftarrow", "rightarrow"], 0.888, 522],
      overbrace: [["leftbrace", "midbrace", "rightbrace"], 1.6, 548],
      underbrace: [["leftbraceunder", "midbraceunder", "rightbraceunder"], 1.6, 548],
      underleftrightarrow: [["leftarrow", "rightarrow"], 0.888, 522],
      xleftrightarrow: [["leftarrow", "rightarrow"], 1.75, 522],
      xLeftrightarrow: [["doubleleftarrow", "doublerightarrow"], 1.75, 560],
      xrightleftharpoons: [["leftharpoondownplus", "rightharpoonplus"], 1.75, 716],
      xleftrightharpoons: [["leftharpoonplus", "rightharpoondownplus"], 1.75, 716],
      xhookleftarrow: [["leftarrow", "righthook"], 1.08, 522],
      xhookrightarrow: [["lefthook", "rightarrow"], 1.08, 522],
      overlinesegment: [["leftlinesegment", "rightlinesegment"], 0.888, 522],
      underlinesegment: [["leftlinesegment", "rightlinesegment"], 0.888, 522],
      overbracket: [["leftbracketover", "rightbracketover"], 1.6, 440],
      underbracket: [["leftbracketunder", "rightbracketunder"], 1.6, 410],
      overgroup: [["leftgroup", "rightgroup"], 0.888, 342],
      undergroup: [["leftgroupunder", "rightgroupunder"], 0.888, 342],
      xmapsto: [["leftmapsto", "rightarrow"], 1.5, 522],
      xtofrom: [["leftToFrom", "rightToFrom"], 1.75, 528],
      // The next three arrows are from the mhchem package.
      // In mhchem.sty, min-length is 2.0em. But these arrows might appear in the
      // document as \xrightarrow or \xrightleftharpoons. Those have
      // min-length = 1.75em, so we set min-length on these next three to match.
      xrightleftarrows: [["baraboveleftarrow", "rightarrowabovebar"], 1.75, 901],
      xrightequilibrium: [["baraboveshortleftharpoon", "rightharpoonaboveshortbar"], 1.75, 716],
      xleftequilibrium: [["shortbaraboveleftharpoon", "shortrightharpoonabovebar"], 1.75, 716]
    };
    wideAccentLabels = /* @__PURE__ */ new Set(["widehat", "widecheck", "widetilde", "utilde"]);
    stretchySvg = function stretchySvg2(group, options) {
      function buildSvgSpan_() {
        var viewBoxWidth = 4e5;
        var label = group.label.slice(1);
        if (wideAccentLabels.has(label) && "base" in group) {
          var numChars = group.base.type === "ordgroup" ? group.base.body.length : 1;
          var viewBoxHeight;
          var pathName;
          var _height;
          if (numChars > 5) {
            if (label === "widehat" || label === "widecheck") {
              viewBoxHeight = 420;
              viewBoxWidth = 2364;
              _height = 0.42;
              pathName = label + "4";
            } else {
              viewBoxHeight = 312;
              viewBoxWidth = 2340;
              _height = 0.34;
              pathName = "tilde4";
            }
          } else {
            var imgIndex = [1, 1, 2, 2, 3, 3][numChars];
            if (label === "widehat" || label === "widecheck") {
              viewBoxWidth = [0, 1062, 2364, 2364, 2364][imgIndex];
              viewBoxHeight = [0, 239, 300, 360, 420][imgIndex];
              _height = [0, 0.24, 0.3, 0.3, 0.36, 0.42][imgIndex];
              pathName = label + imgIndex;
            } else {
              viewBoxWidth = [0, 600, 1033, 2339, 2340][imgIndex];
              viewBoxHeight = [0, 260, 286, 306, 312][imgIndex];
              _height = [0, 0.26, 0.286, 0.3, 0.306, 0.34][imgIndex];
              pathName = "tilde" + imgIndex;
            }
          }
          var path2 = new PathNode(pathName);
          var svgNode2 = new SvgNode([path2], {
            "width": "100%",
            "height": makeEm(_height),
            "viewBox": "0 0 " + viewBoxWidth + " " + viewBoxHeight,
            "preserveAspectRatio": "none"
          });
          return {
            span: makeSvgSpan([], [svgNode2], options),
            minWidth: 0,
            height: _height
          };
        } else {
          var spans = [];
          var data = katexImagesData[label];
          if (!data) {
            throw new Error('No SVG data for "' + label + '".');
          }
          var [paths, _minWidth, _viewBoxHeight] = data;
          var _height2 = _viewBoxHeight / 1e3;
          var numSvgChildren = paths.length;
          var widthClasses;
          var aligns;
          if (numSvgChildren === 1) {
            if (data.length !== 4) {
              throw new Error('Expected 4-tuple for single-path SVG data "' + label + '".');
            }
            widthClasses = ["hide-tail"];
            aligns = [data[3]];
          } else if (numSvgChildren === 2) {
            widthClasses = ["halfarrow-left", "halfarrow-right"];
            aligns = ["xMinYMin", "xMaxYMin"];
          } else if (numSvgChildren === 3) {
            widthClasses = ["brace-left", "brace-center", "brace-right"];
            aligns = ["xMinYMin", "xMidYMin", "xMaxYMin"];
          } else {
            throw new Error("Correct katexImagesData or update code here to support\n                    " + numSvgChildren + " children.");
          }
          for (var i2 = 0; i2 < numSvgChildren; i2++) {
            var _path = new PathNode(paths[i2]);
            var _svgNode = new SvgNode([_path], {
              "width": "400em",
              "height": makeEm(_height2),
              "viewBox": "0 0 " + viewBoxWidth + " " + _viewBoxHeight,
              "preserveAspectRatio": aligns[i2] + " slice"
            });
            var _span = makeSvgSpan([widthClasses[i2]], [_svgNode], options);
            if (numSvgChildren === 1) {
              return {
                span: _span,
                minWidth: _minWidth,
                height: _height2
              };
            } else {
              _span.style.height = makeEm(_height2);
              spans.push(_span);
            }
          }
          return {
            span: makeSpan(["stretchy"], spans, options),
            minWidth: _minWidth,
            height: _height2
          };
        }
      }
      var {
        span,
        minWidth,
        height
      } = buildSvgSpan_();
      span.height = height;
      span.style.height = makeEm(height);
      if (minWidth > 0) {
        span.style.minWidth = makeEm(minWidth);
      }
      return span;
    };
    stretchyEnclose = function stretchyEnclose2(inner2, label, topPad, bottomPad, options) {
      var img;
      var totalHeight = inner2.height + inner2.depth + topPad + bottomPad;
      if (/fbox|color|angl/.test(label)) {
        img = makeSpan(["stretchy", label], [], options);
        if (label === "fbox") {
          var color = options.color && options.getColor();
          if (color) {
            img.style.borderColor = color;
          }
        }
      } else {
        var lines = [];
        if (/^[bx]cancel$/.test(label)) {
          lines.push(new LineNode({
            "x1": "0",
            "y1": "0",
            "x2": "100%",
            "y2": "100%",
            "stroke-width": "0.046em"
          }));
        }
        if (/^x?cancel$/.test(label)) {
          lines.push(new LineNode({
            "x1": "0",
            "y1": "100%",
            "x2": "100%",
            "y2": "0",
            "stroke-width": "0.046em"
          }));
        }
        var svgNode2 = new SvgNode(lines, {
          "width": "100%",
          "height": makeEm(totalHeight)
        });
        img = makeSvgSpan([], [svgNode2], options);
      }
      img.height = totalHeight;
      img.style.height = makeEm(totalHeight);
      return img;
    };
    ATOMS = {
      "bin": 1,
      "close": 1,
      "inner": 1,
      "open": 1,
      "punct": 1,
      "rel": 1
    };
    NON_ATOMS = {
      "accent-token": 1,
      "mathord": 1,
      "op-token": 1,
      "spacing": 1,
      "textord": 1
    };
    getBaseSymbol = (group) => {
      if (group instanceof SymbolNode) {
        return group;
      }
      if (hasHtmlDomChildren(group) && group.children.length === 1) {
        return getBaseSymbol(group.children[0]);
      }
    };
    htmlBuilder$a = (grp, options) => {
      var base;
      var group;
      var supSubGroup;
      if (grp && grp.type === "supsub") {
        group = assertNodeType(grp.base, "accent");
        base = group.base;
        grp.base = base;
        supSubGroup = assertSpan(buildGroup$1(grp, options));
        grp.base = group;
      } else {
        group = assertNodeType(grp, "accent");
        base = group.base;
      }
      var body = buildGroup$1(base, options.havingCrampedStyle());
      var mustShift = group.isShifty && isCharacterBox(base);
      var skew = 0;
      if (mustShift) {
        var _getBaseSymbol$skew, _getBaseSymbol;
        skew = (_getBaseSymbol$skew = (_getBaseSymbol = getBaseSymbol(body)) == null ? void 0 : _getBaseSymbol.skew) != null ? _getBaseSymbol$skew : 0;
      }
      var accentBelow = group.label === "\\c";
      var clearance = accentBelow ? body.height + body.depth : Math.min(body.height, options.fontMetrics().xHeight);
      var accentBody;
      if (!group.isStretchy) {
        var accent2;
        var width;
        if (group.label === "\\vec") {
          accent2 = staticSvg("vec", options);
          width = svgData.vec[1];
        } else {
          accent2 = makeOrd({
            type: "textord",
            mode: group.mode,
            text: group.label
          }, options, "textord");
          accent2 = assertSymbolDomNode(accent2);
          accent2.italic = 0;
          width = accent2.width;
          if (accentBelow) {
            clearance += accent2.depth;
          }
        }
        accentBody = makeSpan(["accent-body"], [accent2]);
        var accentFull = group.label === "\\textcircled";
        if (accentFull) {
          accentBody.classes.push("accent-full");
          clearance = body.height;
        }
        var left = skew;
        if (!accentFull) {
          left -= width / 2;
        }
        accentBody.style.left = makeEm(left);
        if (group.label === "\\textcircled") {
          accentBody.style.top = ".2em";
        }
        accentBody = makeVList({
          positionType: "firstBaseline",
          children: [{
            type: "elem",
            elem: body
          }, {
            type: "kern",
            size: -clearance
          }, {
            type: "elem",
            elem: accentBody
          }]
        });
      } else {
        accentBody = stretchySvg(group, options);
        accentBody = makeVList({
          positionType: "firstBaseline",
          children: [{
            type: "elem",
            elem: body
          }, {
            type: "elem",
            elem: accentBody,
            wrapperClasses: ["svg-align"],
            wrapperStyle: skew > 0 ? {
              width: "calc(100% - " + makeEm(2 * skew) + ")",
              marginLeft: makeEm(2 * skew)
            } : void 0
          }]
        });
      }
      var accentWrap = makeSpan(["mord", "accent"], [accentBody], options);
      if (supSubGroup) {
        supSubGroup.children[0] = accentWrap;
        supSubGroup.height = Math.max(accentWrap.height, supSubGroup.height);
        supSubGroup.classes[0] = "mord";
        return supSubGroup;
      } else {
        return accentWrap;
      }
    };
    mathmlBuilder$9 = (group, options) => {
      var accentNode = group.isStretchy ? stretchyMathML(group.label) : new MathNode("mo", [makeText(group.label, group.mode)]);
      var node2 = new MathNode("mover", [buildGroup2(group.base, options), accentNode]);
      node2.setAttribute("accent", "true");
      return node2;
    };
    NON_STRETCHY_ACCENT_REGEX = new RegExp(["\\acute", "\\grave", "\\ddot", "\\tilde", "\\bar", "\\breve", "\\check", "\\hat", "\\vec", "\\dot", "\\mathring"].map((accent2) => "\\" + accent2).join("|"));
    defineFunction({
      type: "accent",
      names: ["\\acute", "\\grave", "\\ddot", "\\tilde", "\\bar", "\\breve", "\\check", "\\hat", "\\vec", "\\dot", "\\mathring", "\\widecheck", "\\widehat", "\\widetilde", "\\overrightarrow", "\\overleftarrow", "\\Overrightarrow", "\\overleftrightarrow", "\\overgroup", "\\overlinesegment", "\\overleftharpoon", "\\overrightharpoon"],
      props: {
        numArgs: 1
      },
      handler: (context, args) => {
        var base = normalizeArgument(args[0]);
        var isStretchy = !NON_STRETCHY_ACCENT_REGEX.test(context.funcName);
        var isShifty = !isStretchy || context.funcName === "\\widehat" || context.funcName === "\\widetilde" || context.funcName === "\\widecheck";
        return {
          type: "accent",
          mode: context.parser.mode,
          label: context.funcName,
          isStretchy,
          isShifty,
          base
        };
      },
      htmlBuilder: htmlBuilder$a,
      mathmlBuilder: mathmlBuilder$9
    });
    defineFunction({
      type: "accent",
      names: ["\\'", "\\`", "\\^", "\\~", "\\=", "\\u", "\\.", '\\"', "\\c", "\\r", "\\H", "\\v", "\\textcircled"],
      props: {
        numArgs: 1,
        allowedInText: true,
        allowedInMath: true,
        // unless in strict mode
        argTypes: ["primitive"]
      },
      handler: (context, args) => {
        var base = args[0];
        var mode = context.parser.mode;
        if (mode === "math") {
          context.parser.settings.reportNonstrict("mathVsTextAccents", "LaTeX's accent " + context.funcName + " works only in text mode");
          mode = "text";
        }
        return {
          type: "accent",
          mode,
          label: context.funcName,
          isStretchy: false,
          isShifty: true,
          base
        };
      },
      htmlBuilder: htmlBuilder$a,
      mathmlBuilder: mathmlBuilder$9
    });
    defineFunction({
      type: "accentUnder",
      names: ["\\underleftarrow", "\\underrightarrow", "\\underleftrightarrow", "\\undergroup", "\\underlinesegment", "\\utilde"],
      props: {
        numArgs: 1
      },
      handler: (_ref, args) => {
        var {
          parser,
          funcName
        } = _ref;
        var base = args[0];
        return {
          type: "accentUnder",
          mode: parser.mode,
          label: funcName,
          base
        };
      },
      htmlBuilder: (group, options) => {
        var innerGroup = buildGroup$1(group.base, options);
        var accentBody = stretchySvg(group, options);
        var kern = group.label === "\\utilde" ? 0.12 : 0;
        var vlist = makeVList({
          positionType: "top",
          positionData: innerGroup.height,
          children: [{
            type: "elem",
            elem: accentBody,
            wrapperClasses: ["svg-align"]
          }, {
            type: "kern",
            size: kern
          }, {
            type: "elem",
            elem: innerGroup
          }]
        });
        return makeSpan(["mord", "accentunder"], [vlist], options);
      },
      mathmlBuilder: (group, options) => {
        var accentNode = stretchyMathML(group.label);
        var node2 = new MathNode("munder", [buildGroup2(group.base, options), accentNode]);
        node2.setAttribute("accentunder", "true");
        return node2;
      }
    });
    paddedNode = (group) => {
      var node2 = new MathNode("mpadded", group ? [group] : []);
      node2.setAttribute("width", "+0.6em");
      node2.setAttribute("lspace", "0.3em");
      return node2;
    };
    defineFunction({
      type: "xArrow",
      names: [
        "\\xleftarrow",
        "\\xrightarrow",
        "\\xLeftarrow",
        "\\xRightarrow",
        "\\xleftrightarrow",
        "\\xLeftrightarrow",
        "\\xhookleftarrow",
        "\\xhookrightarrow",
        "\\xmapsto",
        "\\xrightharpoondown",
        "\\xrightharpoonup",
        "\\xleftharpoondown",
        "\\xleftharpoonup",
        "\\xrightleftharpoons",
        "\\xleftrightharpoons",
        "\\xlongequal",
        "\\xtwoheadrightarrow",
        "\\xtwoheadleftarrow",
        "\\xtofrom",
        // The next 3 functions are here to support the mhchem extension.
        // Direct use of these functions is discouraged and may break someday.
        "\\xrightleftarrows",
        "\\xrightequilibrium",
        "\\xleftequilibrium",
        // The next 3 functions are here only to support the {CD} environment.
        "\\\\cdrightarrow",
        "\\\\cdleftarrow",
        "\\\\cdlongequal"
      ],
      props: {
        numArgs: 1,
        numOptionalArgs: 1
      },
      handler(_ref, args, optArgs) {
        var {
          parser,
          funcName
        } = _ref;
        return {
          type: "xArrow",
          mode: parser.mode,
          label: funcName,
          body: args[0],
          below: optArgs[0]
        };
      },
      htmlBuilder(group, options) {
        var style = options.style;
        var newOptions = options.havingStyle(style.sup());
        var upperGroup = wrapFragment(buildGroup$1(group.body, newOptions, options), options);
        var arrowPrefix = group.label.slice(0, 2) === "\\x" ? "x" : "cd";
        upperGroup.classes.push(arrowPrefix + "-arrow-pad");
        var lowerGroup;
        if (group.below) {
          newOptions = options.havingStyle(style.sub());
          lowerGroup = wrapFragment(buildGroup$1(group.below, newOptions, options), options);
          lowerGroup.classes.push(arrowPrefix + "-arrow-pad");
        }
        var arrowBody = stretchySvg(group, options);
        var arrowShift = -options.fontMetrics().axisHeight + 0.5 * arrowBody.height;
        var upperShift = -options.fontMetrics().axisHeight - 0.5 * arrowBody.height - 0.111;
        if (upperGroup.depth > 0.25 || group.label === "\\xleftequilibrium") {
          upperShift -= upperGroup.depth;
        }
        var vlist;
        if (lowerGroup) {
          var lowerShift = -options.fontMetrics().axisHeight + lowerGroup.height + 0.5 * arrowBody.height + 0.111;
          vlist = makeVList({
            positionType: "individualShift",
            children: [{
              type: "elem",
              elem: upperGroup,
              shift: upperShift
            }, {
              type: "elem",
              elem: arrowBody,
              shift: arrowShift,
              wrapperClasses: ["svg-align"]
            }, {
              type: "elem",
              elem: lowerGroup,
              shift: lowerShift
            }]
          });
        } else {
          vlist = makeVList({
            positionType: "individualShift",
            children: [{
              type: "elem",
              elem: upperGroup,
              shift: upperShift
            }, {
              type: "elem",
              elem: arrowBody,
              shift: arrowShift,
              wrapperClasses: ["svg-align"]
            }]
          });
        }
        return makeSpan(["mrel", "x-arrow"], [vlist], options);
      },
      mathmlBuilder(group, options) {
        var arrowNode = stretchyMathML(group.label);
        arrowNode.setAttribute("minsize", group.label.charAt(0) === "x" ? "1.75em" : "3.0em");
        var node2;
        if (group.body) {
          var upperNode = paddedNode(buildGroup2(group.body, options));
          if (group.below) {
            var lowerNode = paddedNode(buildGroup2(group.below, options));
            node2 = new MathNode("munderover", [arrowNode, lowerNode, upperNode]);
          } else {
            node2 = new MathNode("mover", [arrowNode, upperNode]);
          }
        } else if (group.below) {
          var _lowerNode = paddedNode(buildGroup2(group.below, options));
          node2 = new MathNode("munder", [arrowNode, _lowerNode]);
        } else {
          node2 = paddedNode();
          node2 = new MathNode("mover", [arrowNode, node2]);
        }
        return node2;
      }
    });
    defineFunction({
      type: "mclass",
      names: ["\\mathord", "\\mathbin", "\\mathrel", "\\mathopen", "\\mathclose", "\\mathpunct", "\\mathinner"],
      props: {
        numArgs: 1,
        primitive: true
      },
      handler(_ref, args) {
        var {
          parser,
          funcName
        } = _ref;
        var body = args[0];
        return {
          type: "mclass",
          mode: parser.mode,
          mclass: "m" + funcName.slice(5),
          // TODO(kevinb): don't prefix with 'm'
          body: ordargument(body),
          isCharacterBox: isCharacterBox(body)
        };
      },
      htmlBuilder: htmlBuilder$9,
      mathmlBuilder: mathmlBuilder$8
    });
    binrelClass = (arg) => {
      var atom = arg.type === "ordgroup" && arg.body.length ? arg.body[0] : arg;
      if (atom.type === "atom" && (atom.family === "bin" || atom.family === "rel")) {
        return "m" + atom.family;
      } else {
        return "mord";
      }
    };
    defineFunction({
      type: "mclass",
      names: ["\\@binrel"],
      props: {
        numArgs: 2
      },
      handler(_ref2, args) {
        var {
          parser
        } = _ref2;
        return {
          type: "mclass",
          mode: parser.mode,
          mclass: binrelClass(args[0]),
          body: ordargument(args[1]),
          isCharacterBox: isCharacterBox(args[1])
        };
      }
    });
    defineFunction({
      type: "mclass",
      names: ["\\stackrel", "\\overset", "\\underset"],
      props: {
        numArgs: 2
      },
      handler(_ref3, args) {
        var {
          parser,
          funcName
        } = _ref3;
        var baseArg = args[1];
        var shiftedArg = args[0];
        var mclass;
        if (funcName !== "\\stackrel") {
          mclass = binrelClass(baseArg);
        } else {
          mclass = "mrel";
        }
        var baseOp = {
          type: "op",
          mode: baseArg.mode,
          limits: true,
          alwaysHandleSupSub: true,
          parentIsSupSub: false,
          symbol: false,
          suppressBaseShift: funcName !== "\\stackrel",
          body: ordargument(baseArg)
        };
        var supsub = {
          type: "supsub",
          mode: shiftedArg.mode,
          base: baseOp,
          sup: funcName === "\\underset" ? null : shiftedArg,
          sub: funcName === "\\underset" ? shiftedArg : null
        };
        return {
          type: "mclass",
          mode: parser.mode,
          mclass,
          body: [supsub],
          isCharacterBox: isCharacterBox(supsub)
        };
      },
      htmlBuilder: htmlBuilder$9,
      mathmlBuilder: mathmlBuilder$8
    });
    defineFunction({
      type: "pmb",
      names: ["\\pmb"],
      props: {
        numArgs: 1,
        allowedInText: true
      },
      handler(_ref, args) {
        var {
          parser
        } = _ref;
        return {
          type: "pmb",
          mode: parser.mode,
          mclass: binrelClass(args[0]),
          body: ordargument(args[0])
        };
      },
      htmlBuilder(group, options) {
        var elements = buildExpression$1(group.body, options, true);
        var node2 = makeSpan([group.mclass], elements, options);
        node2.style.textShadow = "0.02em 0.01em 0.04px";
        return node2;
      },
      mathmlBuilder(group, style) {
        var inner2 = buildExpression2(group.body, style);
        var node2 = new MathNode("mstyle", inner2);
        node2.setAttribute("style", "text-shadow: 0.02em 0.01em 0.04px");
        return node2;
      }
    });
    cdArrowFunctionName = {
      ">": "\\\\cdrightarrow",
      "<": "\\\\cdleftarrow",
      "=": "\\\\cdlongequal",
      "A": "\\uparrow",
      "V": "\\downarrow",
      "|": "\\Vert",
      ".": "no arrow"
    };
    newCell = () => {
      return {
        type: "styling",
        body: [],
        mode: "math",
        style: "display",
        resetFont: true
      };
    };
    isStartOfArrow = (node2) => {
      return node2.type === "textord" && node2.text === "@";
    };
    isLabelEnd = (node2, endChar) => {
      return (node2.type === "mathord" || node2.type === "atom") && node2.text === endChar;
    };
    defineFunction({
      type: "cdlabel",
      names: ["\\\\cdleft", "\\\\cdright"],
      props: {
        numArgs: 1
      },
      handler(_ref, args) {
        var {
          parser,
          funcName
        } = _ref;
        return {
          type: "cdlabel",
          mode: parser.mode,
          side: funcName.slice(4),
          label: args[0]
        };
      },
      htmlBuilder(group, options) {
        var newOptions = options.havingStyle(options.style.sup());
        var label = wrapFragment(buildGroup$1(group.label, newOptions, options), options);
        label.classes.push("cd-label-" + group.side);
        label.style.bottom = makeEm(0.8 - label.depth);
        label.height = 0;
        label.depth = 0;
        return label;
      },
      mathmlBuilder(group, options) {
        var label = new MathNode("mrow", [buildGroup2(group.label, options)]);
        label = new MathNode("mpadded", [label]);
        label.setAttribute("width", "0");
        if (group.side === "left") {
          label.setAttribute("lspace", "-1width");
        }
        label.setAttribute("voffset", "0.7em");
        label = new MathNode("mstyle", [label]);
        label.setAttribute("displaystyle", "false");
        label.setAttribute("scriptlevel", "1");
        return label;
      }
    });
    defineFunction({
      type: "cdlabelparent",
      names: ["\\\\cdparent"],
      props: {
        numArgs: 1
      },
      handler(_ref2, args) {
        var {
          parser
        } = _ref2;
        return {
          type: "cdlabelparent",
          mode: parser.mode,
          fragment: args[0]
        };
      },
      htmlBuilder(group, options) {
        var parent = wrapFragment(buildGroup$1(group.fragment, options), options);
        parent.classes.push("cd-vert-arrow");
        return parent;
      },
      mathmlBuilder(group, options) {
        return new MathNode("mrow", [buildGroup2(group.fragment, options)]);
      }
    });
    defineFunction({
      type: "textord",
      names: ["\\@char"],
      props: {
        numArgs: 1,
        allowedInText: true
      },
      handler(_ref, args) {
        var {
          parser
        } = _ref;
        var arg = assertNodeType(args[0], "ordgroup");
        var group = arg.body;
        var number = "";
        for (var i2 = 0; i2 < group.length; i2++) {
          var node2 = assertNodeType(group[i2], "textord");
          number += node2.text;
        }
        var code = parseInt(number);
        var text2;
        if (isNaN(code)) {
          throw new ParseError("\\@char has non-numeric argument " + number);
        } else if (code < 0 || code >= 1114111) {
          throw new ParseError("\\@char with invalid code point " + number);
        } else if (code <= 65535) {
          text2 = String.fromCharCode(code);
        } else {
          code -= 65536;
          text2 = String.fromCharCode((code >> 10) + 55296, (code & 1023) + 56320);
        }
        return {
          type: "textord",
          mode: parser.mode,
          text: text2
        };
      }
    });
    htmlBuilder$8 = (group, options) => {
      var elements = buildExpression$1(group.body, options.withColor(group.color), false);
      return makeFragment(elements);
    };
    mathmlBuilder$7 = (group, options) => {
      var inner2 = buildExpression2(group.body, options.withColor(group.color));
      var node2 = new MathNode("mstyle", inner2);
      node2.setAttribute("mathcolor", group.color);
      return node2;
    };
    defineFunction({
      type: "color",
      names: ["\\textcolor"],
      props: {
        numArgs: 2,
        allowedInText: true,
        argTypes: ["color", "original"]
      },
      handler(_ref, args) {
        var {
          parser
        } = _ref;
        var color = assertNodeType(args[0], "color-token").color;
        var body = args[1];
        return {
          type: "color",
          mode: parser.mode,
          color,
          body: ordargument(body)
        };
      },
      htmlBuilder: htmlBuilder$8,
      mathmlBuilder: mathmlBuilder$7
    });
    defineFunction({
      type: "color",
      names: ["\\color"],
      props: {
        numArgs: 1,
        allowedInText: true,
        argTypes: ["color"]
      },
      handler(_ref2, args) {
        var {
          parser,
          breakOnTokenText
        } = _ref2;
        var color = assertNodeType(args[0], "color-token").color;
        parser.gullet.macros.set("\\current@color", color);
        var body = parser.parseExpression(true, breakOnTokenText);
        return {
          type: "color",
          mode: parser.mode,
          color,
          body
        };
      },
      htmlBuilder: htmlBuilder$8,
      mathmlBuilder: mathmlBuilder$7
    });
    defineFunction({
      type: "cr",
      names: ["\\\\"],
      props: {
        numArgs: 0,
        numOptionalArgs: 0,
        allowedInText: true
      },
      handler(_ref, args, optArgs) {
        var {
          parser
        } = _ref;
        var size = parser.gullet.future().text === "[" ? parser.parseSizeGroup(true) : null;
        var newLine = !parser.settings.displayMode || !parser.settings.useStrictBehavior("newLineInDisplayMode", "In LaTeX, \\\\ or \\newline does nothing in display mode");
        return {
          type: "cr",
          mode: parser.mode,
          newLine,
          size: size && assertNodeType(size, "size").value
        };
      },
      // The following builders are called only at the top level,
      // not within tabular/array environments.
      htmlBuilder(group, options) {
        var span = makeSpan(["mspace"], [], options);
        if (group.newLine) {
          span.classes.push("newline");
          if (group.size) {
            span.style.marginTop = makeEm(calculateSize(group.size, options));
          }
        }
        return span;
      },
      mathmlBuilder(group, options) {
        var node2 = new MathNode("mspace");
        if (group.newLine) {
          node2.setAttribute("linebreak", "newline");
          if (group.size) {
            node2.setAttribute("height", makeEm(calculateSize(group.size, options)));
          }
        }
        return node2;
      }
    });
    globalMap = {
      "\\global": "\\global",
      "\\long": "\\\\globallong",
      "\\\\globallong": "\\\\globallong",
      "\\def": "\\gdef",
      "\\gdef": "\\gdef",
      "\\edef": "\\xdef",
      "\\xdef": "\\xdef",
      "\\let": "\\\\globallet",
      "\\futurelet": "\\\\globalfuture"
    };
    checkControlSequence = (tok) => {
      var name = tok.text;
      if (/^(?:[\\{}$&#^_]|EOF)$/.test(name)) {
        throw new ParseError("Expected a control sequence", tok);
      }
      return name;
    };
    getRHS = (parser) => {
      var tok = parser.gullet.popToken();
      if (tok.text === "=") {
        tok = parser.gullet.popToken();
        if (tok.text === " ") {
          tok = parser.gullet.popToken();
        }
      }
      return tok;
    };
    letCommand = (parser, name, tok, global) => {
      var macro = parser.gullet.macros.get(tok.text);
      if (macro == null) {
        tok.noexpand = true;
        macro = {
          tokens: [tok],
          numArgs: 0,
          // reproduce the same behavior in expansion
          unexpandable: !parser.gullet.isExpandable(tok.text)
        };
      }
      parser.gullet.macros.set(name, macro, global);
    };
    defineFunction({
      type: "internal",
      names: [
        "\\global",
        "\\long",
        "\\\\globallong"
        // can’t be entered directly
      ],
      props: {
        numArgs: 0,
        allowedInText: true
      },
      handler(_ref) {
        var {
          parser,
          funcName
        } = _ref;
        parser.consumeSpaces();
        var token = parser.fetch();
        if (globalMap[token.text]) {
          if (funcName === "\\global" || funcName === "\\\\globallong") {
            token.text = globalMap[token.text];
          }
          return assertNodeType(parser.parseFunction(), "internal");
        }
        throw new ParseError("Invalid token after macro prefix", token);
      }
    });
    defineFunction({
      type: "internal",
      names: ["\\def", "\\gdef", "\\edef", "\\xdef"],
      props: {
        numArgs: 0,
        allowedInText: true,
        primitive: true
      },
      handler(_ref2) {
        var {
          parser,
          funcName
        } = _ref2;
        var tok = parser.gullet.popToken();
        var name = tok.text;
        if (/^(?:[\\{}$&#^_]|EOF)$/.test(name)) {
          throw new ParseError("Expected a control sequence", tok);
        }
        var numArgs = 0;
        var insert;
        var delimiters2 = [[]];
        while (parser.gullet.future().text !== "{") {
          tok = parser.gullet.popToken();
          if (tok.text === "#") {
            if (parser.gullet.future().text === "{") {
              insert = parser.gullet.future();
              delimiters2[numArgs].push("{");
              break;
            }
            tok = parser.gullet.popToken();
            if (!/^[1-9]$/.test(tok.text)) {
              throw new ParseError('Invalid argument number "' + tok.text + '"');
            }
            if (parseInt(tok.text) !== numArgs + 1) {
              throw new ParseError('Argument number "' + tok.text + '" out of order');
            }
            numArgs++;
            delimiters2.push([]);
          } else if (tok.text === "EOF") {
            throw new ParseError("Expected a macro definition");
          } else {
            delimiters2[numArgs].push(tok.text);
          }
        }
        var {
          tokens
        } = parser.gullet.consumeArg();
        if (insert) {
          tokens.unshift(insert);
        }
        if (funcName === "\\edef" || funcName === "\\xdef") {
          tokens = parser.gullet.expandTokens(tokens);
          tokens.reverse();
        }
        parser.gullet.macros.set(name, {
          tokens,
          numArgs,
          delimiters: delimiters2
        }, funcName === globalMap[funcName]);
        return {
          type: "internal",
          mode: parser.mode
        };
      }
    });
    defineFunction({
      type: "internal",
      names: [
        "\\let",
        "\\\\globallet"
        // can’t be entered directly
      ],
      props: {
        numArgs: 0,
        allowedInText: true,
        primitive: true
      },
      handler(_ref3) {
        var {
          parser,
          funcName
        } = _ref3;
        var name = checkControlSequence(parser.gullet.popToken());
        parser.gullet.consumeSpaces();
        var tok = getRHS(parser);
        letCommand(parser, name, tok, funcName === "\\\\globallet");
        return {
          type: "internal",
          mode: parser.mode
        };
      }
    });
    defineFunction({
      type: "internal",
      names: [
        "\\futurelet",
        "\\\\globalfuture"
        // can’t be entered directly
      ],
      props: {
        numArgs: 0,
        allowedInText: true,
        primitive: true
      },
      handler(_ref4) {
        var {
          parser,
          funcName
        } = _ref4;
        var name = checkControlSequence(parser.gullet.popToken());
        var middle = parser.gullet.popToken();
        var tok = parser.gullet.popToken();
        letCommand(parser, name, tok, funcName === "\\\\globalfuture");
        parser.gullet.pushToken(tok);
        parser.gullet.pushToken(middle);
        return {
          type: "internal",
          mode: parser.mode
        };
      }
    });
    getMetrics = function getMetrics2(symbol, font, mode) {
      var replace = symbols.math[symbol] && symbols.math[symbol].replace;
      var metrics = getCharacterMetrics(replace || symbol, font, mode);
      if (!metrics) {
        throw new Error("Unsupported symbol " + symbol + " and font size " + font + ".");
      }
      return metrics;
    };
    styleWrap = function styleWrap2(delim, toStyle, options, classes) {
      var newOptions = options.havingBaseStyle(toStyle);
      var span = makeSpan(classes.concat(newOptions.sizingClasses(options)), [delim], options);
      var delimSizeMultiplier = newOptions.sizeMultiplier / options.sizeMultiplier;
      span.height *= delimSizeMultiplier;
      span.depth *= delimSizeMultiplier;
      span.maxFontSize = newOptions.sizeMultiplier;
      return span;
    };
    centerSpan = function centerSpan2(span, options, style) {
      var newOptions = options.havingBaseStyle(style);
      var shift = (1 - options.sizeMultiplier / newOptions.sizeMultiplier) * options.fontMetrics().axisHeight;
      span.classes.push("delimcenter");
      span.style.top = makeEm(shift);
      span.height -= shift;
      span.depth += shift;
    };
    makeSmallDelim = function makeSmallDelim2(delim, style, center, options, mode, classes) {
      var text2 = makeSymbol(delim, "Main-Regular", mode, options);
      var span = styleWrap(text2, style, options, classes);
      if (center) {
        centerSpan(span, options, style);
      }
      return span;
    };
    mathrmSize = function mathrmSize2(value, size, mode, options) {
      return makeSymbol(value, "Size" + size + "-Regular", mode, options);
    };
    makeLargeDelim = function makeLargeDelim2(delim, size, center, options, mode, classes) {
      var inner2 = mathrmSize(delim, size, mode, options);
      var span = styleWrap(makeSpan(["delimsizing", "size" + size], [inner2], options), Style$1.TEXT, options, classes);
      if (center) {
        centerSpan(span, options, Style$1.TEXT);
      }
      return span;
    };
    makeGlyphSpan = function makeGlyphSpan2(symbol, font, mode) {
      var sizeClass;
      if (font === "Size1-Regular") {
        sizeClass = "delim-size1";
      } else {
        sizeClass = "delim-size4";
      }
      var corner = makeSpan(["delimsizinginner", sizeClass], [makeSpan([], [makeSymbol(symbol, font, mode)])]);
      return {
        type: "elem",
        elem: corner
      };
    };
    makeInner = function makeInner2(ch2, height, options) {
      var width = fontMetricsData["Size4-Regular"][ch2.charCodeAt(0)] ? fontMetricsData["Size4-Regular"][ch2.charCodeAt(0)][4] : fontMetricsData["Size1-Regular"][ch2.charCodeAt(0)][4];
      var path2 = new PathNode("inner", innerPath(ch2, Math.round(1e3 * height)));
      var svgNode2 = new SvgNode([path2], {
        "width": makeEm(width),
        "height": makeEm(height),
        // Override CSS rule `.katex svg { width: 100% }`
        "style": "width:" + makeEm(width),
        "viewBox": "0 0 " + 1e3 * width + " " + Math.round(1e3 * height),
        "preserveAspectRatio": "xMinYMin"
      });
      var span = makeSvgSpan([], [svgNode2], options);
      span.height = height;
      span.style.height = makeEm(height);
      span.style.width = makeEm(width);
      return {
        type: "elem",
        elem: span
      };
    };
    lapInEms = 8e-3;
    lap = {
      type: "kern",
      size: -1 * lapInEms
    };
    verts = /* @__PURE__ */ new Set(["|", "\\lvert", "\\rvert", "\\vert"]);
    doubleVerts = /* @__PURE__ */ new Set(["\\|", "\\lVert", "\\rVert", "\\Vert"]);
    makeStackedDelim = function makeStackedDelim2(delim, heightTotal, center, options, mode, classes) {
      var top;
      var middle;
      var repeat;
      var bottom;
      var svgLabel = "";
      var viewBoxWidth = 0;
      top = repeat = bottom = delim;
      middle = null;
      var font = "Size1-Regular";
      if (delim === "\\uparrow") {
        repeat = bottom = "\u23D0";
      } else if (delim === "\\Uparrow") {
        repeat = bottom = "\u2016";
      } else if (delim === "\\downarrow") {
        top = repeat = "\u23D0";
      } else if (delim === "\\Downarrow") {
        top = repeat = "\u2016";
      } else if (delim === "\\updownarrow") {
        top = "\\uparrow";
        repeat = "\u23D0";
        bottom = "\\downarrow";
      } else if (delim === "\\Updownarrow") {
        top = "\\Uparrow";
        repeat = "\u2016";
        bottom = "\\Downarrow";
      } else if (verts.has(delim)) {
        repeat = "\u2223";
        svgLabel = "vert";
        viewBoxWidth = 333;
      } else if (doubleVerts.has(delim)) {
        repeat = "\u2225";
        svgLabel = "doublevert";
        viewBoxWidth = 556;
      } else if (delim === "[" || delim === "\\lbrack") {
        top = "\u23A1";
        repeat = "\u23A2";
        bottom = "\u23A3";
        font = "Size4-Regular";
        svgLabel = "lbrack";
        viewBoxWidth = 667;
      } else if (delim === "]" || delim === "\\rbrack") {
        top = "\u23A4";
        repeat = "\u23A5";
        bottom = "\u23A6";
        font = "Size4-Regular";
        svgLabel = "rbrack";
        viewBoxWidth = 667;
      } else if (delim === "\\lfloor" || delim === "\u230A") {
        repeat = top = "\u23A2";
        bottom = "\u23A3";
        font = "Size4-Regular";
        svgLabel = "lfloor";
        viewBoxWidth = 667;
      } else if (delim === "\\lceil" || delim === "\u2308") {
        top = "\u23A1";
        repeat = bottom = "\u23A2";
        font = "Size4-Regular";
        svgLabel = "lceil";
        viewBoxWidth = 667;
      } else if (delim === "\\rfloor" || delim === "\u230B") {
        repeat = top = "\u23A5";
        bottom = "\u23A6";
        font = "Size4-Regular";
        svgLabel = "rfloor";
        viewBoxWidth = 667;
      } else if (delim === "\\rceil" || delim === "\u2309") {
        top = "\u23A4";
        repeat = bottom = "\u23A5";
        font = "Size4-Regular";
        svgLabel = "rceil";
        viewBoxWidth = 667;
      } else if (delim === "(" || delim === "\\lparen") {
        top = "\u239B";
        repeat = "\u239C";
        bottom = "\u239D";
        font = "Size4-Regular";
        svgLabel = "lparen";
        viewBoxWidth = 875;
      } else if (delim === ")" || delim === "\\rparen") {
        top = "\u239E";
        repeat = "\u239F";
        bottom = "\u23A0";
        font = "Size4-Regular";
        svgLabel = "rparen";
        viewBoxWidth = 875;
      } else if (delim === "\\{" || delim === "\\lbrace") {
        top = "\u23A7";
        middle = "\u23A8";
        bottom = "\u23A9";
        repeat = "\u23AA";
        font = "Size4-Regular";
      } else if (delim === "\\}" || delim === "\\rbrace") {
        top = "\u23AB";
        middle = "\u23AC";
        bottom = "\u23AD";
        repeat = "\u23AA";
        font = "Size4-Regular";
      } else if (delim === "\\lgroup" || delim === "\u27EE") {
        top = "\u23A7";
        bottom = "\u23A9";
        repeat = "\u23AA";
        font = "Size4-Regular";
      } else if (delim === "\\rgroup" || delim === "\u27EF") {
        top = "\u23AB";
        bottom = "\u23AD";
        repeat = "\u23AA";
        font = "Size4-Regular";
      } else if (delim === "\\lmoustache" || delim === "\u23B0") {
        top = "\u23A7";
        bottom = "\u23AD";
        repeat = "\u23AA";
        font = "Size4-Regular";
      } else if (delim === "\\rmoustache" || delim === "\u23B1") {
        top = "\u23AB";
        bottom = "\u23A9";
        repeat = "\u23AA";
        font = "Size4-Regular";
      }
      var topMetrics = getMetrics(top, font, mode);
      var topHeightTotal = topMetrics.height + topMetrics.depth;
      var repeatMetrics = getMetrics(repeat, font, mode);
      var repeatHeightTotal = repeatMetrics.height + repeatMetrics.depth;
      var bottomMetrics = getMetrics(bottom, font, mode);
      var bottomHeightTotal = bottomMetrics.height + bottomMetrics.depth;
      var middleHeightTotal = 0;
      var middleFactor = 1;
      if (middle !== null) {
        var middleMetrics = getMetrics(middle, font, mode);
        middleHeightTotal = middleMetrics.height + middleMetrics.depth;
        middleFactor = 2;
      }
      var minHeight = topHeightTotal + bottomHeightTotal + middleHeightTotal;
      var repeatCount = Math.max(0, Math.ceil((heightTotal - minHeight) / (middleFactor * repeatHeightTotal)));
      var realHeightTotal = minHeight + repeatCount * middleFactor * repeatHeightTotal;
      var axisHeight = options.fontMetrics().axisHeight;
      if (center) {
        axisHeight *= options.sizeMultiplier;
      }
      var depth = realHeightTotal / 2 - axisHeight;
      var stack = [];
      if (svgLabel.length > 0) {
        var midHeight = realHeightTotal - topHeightTotal - bottomHeightTotal;
        var viewBoxHeight = Math.round(realHeightTotal * 1e3);
        var pathStr = tallDelim(svgLabel, Math.round(midHeight * 1e3));
        var path2 = new PathNode(svgLabel, pathStr);
        var width = makeEm(viewBoxWidth / 1e3);
        var height = makeEm(viewBoxHeight / 1e3);
        var svg = new SvgNode([path2], {
          "width": width,
          "height": height,
          "viewBox": "0 0 " + viewBoxWidth + " " + viewBoxHeight
        });
        var wrapper = makeSvgSpan([], [svg], options);
        wrapper.height = viewBoxHeight / 1e3;
        wrapper.style.width = width;
        wrapper.style.height = height;
        stack.push({
          type: "elem",
          elem: wrapper
        });
      } else {
        stack.push(makeGlyphSpan(bottom, font, mode));
        stack.push(lap);
        if (middle === null) {
          var innerHeight2 = realHeightTotal - topHeightTotal - bottomHeightTotal + 2 * lapInEms;
          stack.push(makeInner(repeat, innerHeight2, options));
        } else {
          var _innerHeight = (realHeightTotal - topHeightTotal - bottomHeightTotal - middleHeightTotal) / 2 + 2 * lapInEms;
          stack.push(makeInner(repeat, _innerHeight, options));
          stack.push(lap);
          stack.push(makeGlyphSpan(middle, font, mode));
          stack.push(lap);
          stack.push(makeInner(repeat, _innerHeight, options));
        }
        stack.push(lap);
        stack.push(makeGlyphSpan(top, font, mode));
      }
      var newOptions = options.havingBaseStyle(Style$1.TEXT);
      var inner2 = makeVList({
        positionType: "bottom",
        positionData: depth,
        children: stack
      });
      return styleWrap(makeSpan(["delimsizing", "mult"], [inner2], newOptions), Style$1.TEXT, options, classes);
    };
    vbPad = 80;
    emPad = 0.08;
    sqrtSvg = function sqrtSvg2(sqrtName, height, viewBoxHeight, extraVinculum, options) {
      var path2 = sqrtPath(sqrtName, extraVinculum, viewBoxHeight);
      var pathNode = new PathNode(sqrtName, path2);
      var svg = new SvgNode([pathNode], {
        // Note: 1000:1 ratio of viewBox to document em width.
        "width": "400em",
        "height": makeEm(height),
        "viewBox": "0 0 400000 " + viewBoxHeight,
        "preserveAspectRatio": "xMinYMin slice"
      });
      return makeSvgSpan(["hide-tail"], [svg], options);
    };
    makeSqrtImage = function makeSqrtImage2(height, options) {
      var newOptions = options.havingBaseSizing();
      var delim = traverseSequence("\\surd", height * newOptions.sizeMultiplier, stackLargeDelimiterSequence, newOptions);
      var sizeMultiplier = newOptions.sizeMultiplier;
      var extraVinculum = Math.max(0, options.minRuleThickness - options.fontMetrics().sqrtRuleThickness);
      var span;
      var spanHeight;
      var texHeight;
      var viewBoxHeight;
      var advanceWidth;
      if (delim.type === "small") {
        viewBoxHeight = 1e3 + 1e3 * extraVinculum + vbPad;
        if (height < 1) {
          sizeMultiplier = 1;
        } else if (height < 1.4) {
          sizeMultiplier = 0.7;
        }
        spanHeight = (1 + extraVinculum + emPad) / sizeMultiplier;
        texHeight = (1 + extraVinculum) / sizeMultiplier;
        span = sqrtSvg("sqrtMain", spanHeight, viewBoxHeight, extraVinculum, options);
        span.style.minWidth = "0.853em";
        advanceWidth = 0.833 / sizeMultiplier;
      } else if (delim.type === "large") {
        viewBoxHeight = (1e3 + vbPad) * sizeToMaxHeight[delim.size];
        texHeight = (sizeToMaxHeight[delim.size] + extraVinculum) / sizeMultiplier;
        spanHeight = (sizeToMaxHeight[delim.size] + extraVinculum + emPad) / sizeMultiplier;
        span = sqrtSvg("sqrtSize" + delim.size, spanHeight, viewBoxHeight, extraVinculum, options);
        span.style.minWidth = "1.02em";
        advanceWidth = 1 / sizeMultiplier;
      } else {
        spanHeight = height + extraVinculum + emPad;
        texHeight = height + extraVinculum;
        viewBoxHeight = Math.floor(1e3 * height + extraVinculum) + vbPad;
        span = sqrtSvg("sqrtTall", spanHeight, viewBoxHeight, extraVinculum, options);
        span.style.minWidth = "0.742em";
        advanceWidth = 1.056;
      }
      span.height = texHeight;
      span.style.height = makeEm(spanHeight);
      return {
        span,
        advanceWidth,
        // Calculate the actual line width.
        // This actually should depend on the chosen font -- e.g. \boldmath
        // should use the thicker surd symbols from e.g. KaTeX_Main-Bold, and
        // have thicker rules.
        ruleWidth: (options.fontMetrics().sqrtRuleThickness + extraVinculum) * sizeMultiplier
      };
    };
    stackLargeDelimiters = /* @__PURE__ */ new Set(["(", "\\lparen", ")", "\\rparen", "[", "\\lbrack", "]", "\\rbrack", "\\{", "\\lbrace", "\\}", "\\rbrace", "\\lfloor", "\\rfloor", "\u230A", "\u230B", "\\lceil", "\\rceil", "\u2308", "\u2309", "\\surd"]);
    stackAlwaysDelimiters = /* @__PURE__ */ new Set(["\\uparrow", "\\downarrow", "\\updownarrow", "\\Uparrow", "\\Downarrow", "\\Updownarrow", "|", "\\|", "\\vert", "\\Vert", "\\lvert", "\\rvert", "\\lVert", "\\rVert", "\\lgroup", "\\rgroup", "\u27EE", "\u27EF", "\\lmoustache", "\\rmoustache", "\u23B0", "\u23B1"]);
    stackNeverDelimiters = /* @__PURE__ */ new Set(["<", ">", "\\langle", "\\rangle", "/", "\\backslash", "\\lt", "\\gt"]);
    sizeToMaxHeight = [0, 1.2, 1.8, 2.4, 3];
    makeSizedDelim = function makeSizedDelim2(delim, size, options, mode, classes) {
      if (delim === "<" || delim === "\\lt" || delim === "\u27E8") {
        delim = "\\langle";
      } else if (delim === ">" || delim === "\\gt" || delim === "\u27E9") {
        delim = "\\rangle";
      }
      if (stackLargeDelimiters.has(delim) || stackNeverDelimiters.has(delim)) {
        return makeLargeDelim(delim, size, false, options, mode, classes);
      } else if (stackAlwaysDelimiters.has(delim)) {
        return makeStackedDelim(delim, sizeToMaxHeight[size], false, options, mode, classes);
      } else {
        throw new ParseError("Illegal delimiter: '" + delim + "'");
      }
    };
    stackNeverDelimiterSequence = [{
      type: "small",
      style: Style$1.SCRIPTSCRIPT
    }, {
      type: "small",
      style: Style$1.SCRIPT
    }, {
      type: "small",
      style: Style$1.TEXT
    }, {
      type: "large",
      size: 1
    }, {
      type: "large",
      size: 2
    }, {
      type: "large",
      size: 3
    }, {
      type: "large",
      size: 4
    }];
    stackAlwaysDelimiterSequence = [{
      type: "small",
      style: Style$1.SCRIPTSCRIPT
    }, {
      type: "small",
      style: Style$1.SCRIPT
    }, {
      type: "small",
      style: Style$1.TEXT
    }, {
      type: "stack"
    }];
    stackLargeDelimiterSequence = [{
      type: "small",
      style: Style$1.SCRIPTSCRIPT
    }, {
      type: "small",
      style: Style$1.SCRIPT
    }, {
      type: "small",
      style: Style$1.TEXT
    }, {
      type: "large",
      size: 1
    }, {
      type: "large",
      size: 2
    }, {
      type: "large",
      size: 3
    }, {
      type: "large",
      size: 4
    }, {
      type: "stack"
    }];
    delimTypeToFont = function delimTypeToFont2(type) {
      if (type.type === "small") {
        return "Main-Regular";
      } else if (type.type === "large") {
        return "Size" + type.size + "-Regular";
      } else if (type.type === "stack") {
        return "Size4-Regular";
      } else {
        var delimKind = type.type;
        throw new Error("Add support for delim type '" + delimKind + "' here.");
      }
    };
    traverseSequence = function traverseSequence2(delim, height, sequence, options) {
      var start = Math.min(2, 3 - options.style.size);
      for (var i2 = start; i2 < sequence.length; i2++) {
        var delimType = sequence[i2];
        if (delimType.type === "stack") {
          break;
        }
        var metrics = getMetrics(delim, delimTypeToFont(delimType), "math");
        var heightDepth = metrics.height + metrics.depth;
        if (delimType.type === "small") {
          var newOptions = options.havingBaseStyle(delimType.style);
          heightDepth *= newOptions.sizeMultiplier;
        }
        if (heightDepth > height) {
          return delimType;
        }
      }
      return sequence[sequence.length - 1];
    };
    makeCustomSizedDelim = function makeCustomSizedDelim2(delim, height, center, options, mode, classes) {
      if (delim === "<" || delim === "\\lt" || delim === "\u27E8") {
        delim = "\\langle";
      } else if (delim === ">" || delim === "\\gt" || delim === "\u27E9") {
        delim = "\\rangle";
      }
      var sequence;
      if (stackNeverDelimiters.has(delim)) {
        sequence = stackNeverDelimiterSequence;
      } else if (stackLargeDelimiters.has(delim)) {
        sequence = stackLargeDelimiterSequence;
      } else {
        sequence = stackAlwaysDelimiterSequence;
      }
      var delimType = traverseSequence(delim, height, sequence, options);
      if (delimType.type === "small") {
        return makeSmallDelim(delim, delimType.style, center, options, mode, classes);
      } else if (delimType.type === "large") {
        return makeLargeDelim(delim, delimType.size, center, options, mode, classes);
      } else {
        return makeStackedDelim(delim, height, center, options, mode, classes);
      }
    };
    makeLeftRightDelim = function makeLeftRightDelim2(delim, height, depth, options, mode, classes) {
      var axisHeight = options.fontMetrics().axisHeight * options.sizeMultiplier;
      var delimiterFactor = 901;
      var delimiterExtend = 5 / options.fontMetrics().ptPerEm;
      var maxDistFromAxis = Math.max(height - axisHeight, depth + axisHeight);
      var totalHeight = Math.max(
        // In real TeX, calculations are done using integral values which are
        // 65536 per pt, or 655360 per em. So, the division here truncates in
        // TeX but doesn't here, producing different results. If we wanted to
        // exactly match TeX's calculation, we could do
        //   Math.floor(655360 * maxDistFromAxis / 500) *
        //    delimiterFactor / 655360
        // (To see the difference, compare
        //    x^{x^{\left(\rule{0.1em}{0.68em}\right)}}
        // in TeX and KaTeX)
        maxDistFromAxis / 500 * delimiterFactor,
        2 * maxDistFromAxis - delimiterExtend
      );
      return makeCustomSizedDelim(delim, totalHeight, true, options, mode, classes);
    };
    delimiterSizes = {
      "\\bigl": {
        mclass: "mopen",
        size: 1
      },
      "\\Bigl": {
        mclass: "mopen",
        size: 2
      },
      "\\biggl": {
        mclass: "mopen",
        size: 3
      },
      "\\Biggl": {
        mclass: "mopen",
        size: 4
      },
      "\\bigr": {
        mclass: "mclose",
        size: 1
      },
      "\\Bigr": {
        mclass: "mclose",
        size: 2
      },
      "\\biggr": {
        mclass: "mclose",
        size: 3
      },
      "\\Biggr": {
        mclass: "mclose",
        size: 4
      },
      "\\bigm": {
        mclass: "mrel",
        size: 1
      },
      "\\Bigm": {
        mclass: "mrel",
        size: 2
      },
      "\\biggm": {
        mclass: "mrel",
        size: 3
      },
      "\\Biggm": {
        mclass: "mrel",
        size: 4
      },
      "\\big": {
        mclass: "mord",
        size: 1
      },
      "\\Big": {
        mclass: "mord",
        size: 2
      },
      "\\bigg": {
        mclass: "mord",
        size: 3
      },
      "\\Bigg": {
        mclass: "mord",
        size: 4
      }
    };
    delimiters = /* @__PURE__ */ new Set(["(", "\\lparen", ")", "\\rparen", "[", "\\lbrack", "]", "\\rbrack", "\\{", "\\lbrace", "\\}", "\\rbrace", "\\lfloor", "\\rfloor", "\u230A", "\u230B", "\\lceil", "\\rceil", "\u2308", "\u2309", "<", ">", "\\langle", "\u27E8", "\\rangle", "\u27E9", "\\lt", "\\gt", "\\lvert", "\\rvert", "\\lVert", "\\rVert", "\\lgroup", "\\rgroup", "\u27EE", "\u27EF", "\\lmoustache", "\\rmoustache", "\u23B0", "\u23B1", "/", "\\backslash", "|", "\\vert", "\\|", "\\Vert", "\\uparrow", "\\Uparrow", "\\downarrow", "\\Downarrow", "\\updownarrow", "\\Updownarrow", "."]);
    defineFunction({
      type: "delimsizing",
      names: ["\\bigl", "\\Bigl", "\\biggl", "\\Biggl", "\\bigr", "\\Bigr", "\\biggr", "\\Biggr", "\\bigm", "\\Bigm", "\\biggm", "\\Biggm", "\\big", "\\Big", "\\bigg", "\\Bigg"],
      props: {
        numArgs: 1,
        argTypes: ["primitive"]
      },
      handler: (context, args) => {
        var delim = checkDelimiter(args[0], context);
        return {
          type: "delimsizing",
          mode: context.parser.mode,
          size: delimiterSizes[context.funcName].size,
          mclass: delimiterSizes[context.funcName].mclass,
          delim: delim.text
        };
      },
      htmlBuilder: (group, options) => {
        if (group.delim === ".") {
          return makeSpan([group.mclass]);
        }
        return makeSizedDelim(group.delim, group.size, options, group.mode, [group.mclass]);
      },
      mathmlBuilder: (group) => {
        var children = [];
        if (group.delim !== ".") {
          children.push(makeText(group.delim, group.mode));
        }
        var node2 = new MathNode("mo", children);
        if (group.mclass === "mopen" || group.mclass === "mclose") {
          node2.setAttribute("fence", "true");
        } else {
          node2.setAttribute("fence", "false");
        }
        node2.setAttribute("stretchy", "true");
        var size = makeEm(sizeToMaxHeight[group.size]);
        node2.setAttribute("minsize", size);
        node2.setAttribute("maxsize", size);
        return node2;
      }
    });
    defineFunction({
      type: "leftright-right",
      names: ["\\right"],
      props: {
        numArgs: 1,
        primitive: true
      },
      handler: (context, args) => {
        var color = context.parser.gullet.macros.get("\\current@color");
        if (color && typeof color !== "string") {
          throw new ParseError("\\current@color set to non-string in \\right");
        }
        return {
          type: "leftright-right",
          mode: context.parser.mode,
          delim: checkDelimiter(args[0], context).text,
          color
          // undefined if not set via \color
        };
      }
    });
    defineFunction({
      type: "leftright",
      names: ["\\left"],
      props: {
        numArgs: 1,
        primitive: true
      },
      handler: (context, args) => {
        var delim = checkDelimiter(args[0], context);
        var parser = context.parser;
        ++parser.leftrightDepth;
        var body = parser.parseExpression(false);
        --parser.leftrightDepth;
        parser.expect("\\right", false);
        var right = assertNodeType(parser.parseFunction(), "leftright-right");
        return {
          type: "leftright",
          mode: parser.mode,
          body,
          left: delim.text,
          right: right.delim,
          rightColor: right.color
        };
      },
      htmlBuilder: (group, options) => {
        assertParsed(group);
        var inner2 = buildExpression$1(group.body, options, true, ["mopen", "mclose"]);
        var innerHeight2 = 0;
        var innerDepth = 0;
        var hadMiddle = false;
        for (var i2 = 0; i2 < inner2.length; i2++) {
          var node2 = inner2[i2];
          if (isMiddleDelimNode(node2)) {
            hadMiddle = true;
          } else {
            innerHeight2 = Math.max(inner2[i2].height, innerHeight2);
            innerDepth = Math.max(inner2[i2].depth, innerDepth);
          }
        }
        innerHeight2 *= options.sizeMultiplier;
        innerDepth *= options.sizeMultiplier;
        var leftDelim;
        if (group.left === ".") {
          leftDelim = makeNullDelimiter(options, ["mopen"]);
        } else {
          leftDelim = makeLeftRightDelim(group.left, innerHeight2, innerDepth, options, group.mode, ["mopen"]);
        }
        inner2.unshift(leftDelim);
        if (hadMiddle) {
          for (var _i6 = 1; _i6 < inner2.length; _i6++) {
            var middleDelim = inner2[_i6];
            if (isMiddleDelimNode(middleDelim)) {
              var isMiddle = middleDelim.isMiddle;
              inner2[_i6] = makeLeftRightDelim(isMiddle.delim, innerHeight2, innerDepth, isMiddle.options, group.mode, []);
            }
          }
        }
        var rightDelim;
        if (group.right === ".") {
          rightDelim = makeNullDelimiter(options, ["mclose"]);
        } else {
          var colorOptions = group.rightColor ? options.withColor(group.rightColor) : options;
          rightDelim = makeLeftRightDelim(group.right, innerHeight2, innerDepth, colorOptions, group.mode, ["mclose"]);
        }
        inner2.push(rightDelim);
        return makeSpan(["minner"], inner2, options);
      },
      mathmlBuilder: (group, options) => {
        assertParsed(group);
        var inner2 = buildExpression2(group.body, options);
        if (group.left !== ".") {
          var leftNode = new MathNode("mo", [makeText(group.left, group.mode)]);
          leftNode.setAttribute("fence", "true");
          inner2.unshift(leftNode);
        }
        if (group.right !== ".") {
          var rightNode = new MathNode("mo", [makeText(group.right, group.mode)]);
          rightNode.setAttribute("fence", "true");
          if (group.rightColor) {
            rightNode.setAttribute("mathcolor", group.rightColor);
          }
          inner2.push(rightNode);
        }
        return makeRow(inner2);
      }
    });
    defineFunction({
      type: "middle",
      names: ["\\middle"],
      props: {
        numArgs: 1,
        primitive: true
      },
      handler: (context, args) => {
        var delim = checkDelimiter(args[0], context);
        if (!context.parser.leftrightDepth) {
          throw new ParseError("\\middle without preceding \\left", delim);
        }
        return {
          type: "middle",
          mode: context.parser.mode,
          delim: delim.text
        };
      },
      htmlBuilder: (group, options) => {
        var middleDelim;
        if (group.delim === ".") {
          middleDelim = makeNullDelimiter(options, []);
        } else {
          middleDelim = makeSizedDelim(group.delim, 1, options, group.mode, []);
          middleDelim.isMiddle = {
            delim: group.delim,
            options
          };
        }
        return middleDelim;
      },
      mathmlBuilder: (group, options) => {
        var textNode = group.delim === "\\vert" || group.delim === "|" ? makeText("|", "text") : makeText(group.delim, group.mode);
        var middleNode = new MathNode("mo", [textNode]);
        middleNode.setAttribute("fence", "true");
        middleNode.setAttribute("lspace", "0.05em");
        middleNode.setAttribute("rspace", "0.05em");
        return middleNode;
      }
    });
    htmlBuilder$7 = (group, options) => {
      var inner2 = wrapFragment(buildGroup$1(group.body, options), options);
      var label = group.label.slice(1);
      var scale = options.sizeMultiplier;
      var img;
      var imgShift;
      var isSingleChar = isCharacterBox(group.body);
      if (label === "sout") {
        img = makeSpan(["stretchy", "sout"]);
        img.height = options.fontMetrics().defaultRuleThickness / scale;
        imgShift = -0.5 * options.fontMetrics().xHeight;
      } else if (label === "phase") {
        var lineWeight = calculateSize({
          number: 0.6,
          unit: "pt"
        }, options);
        var clearance = calculateSize({
          number: 0.35,
          unit: "ex"
        }, options);
        var newOptions = options.havingBaseSizing();
        scale = scale / newOptions.sizeMultiplier;
        var angleHeight = inner2.height + inner2.depth + lineWeight + clearance;
        inner2.style.paddingLeft = makeEm(angleHeight / 2 + lineWeight);
        var viewBoxHeight = Math.floor(1e3 * angleHeight * scale);
        var path2 = phasePath(viewBoxHeight);
        var svgNode2 = new SvgNode([new PathNode("phase", path2)], {
          "width": "400em",
          "height": makeEm(viewBoxHeight / 1e3),
          "viewBox": "0 0 400000 " + viewBoxHeight,
          "preserveAspectRatio": "xMinYMin slice"
        });
        img = makeSvgSpan(["hide-tail"], [svgNode2], options);
        img.style.height = makeEm(angleHeight);
        imgShift = inner2.depth + lineWeight + clearance;
      } else {
        if (/cancel/.test(label)) {
          if (!isSingleChar) {
            inner2.classes.push("cancel-pad");
          }
        } else if (label === "angl") {
          inner2.classes.push("anglpad");
        } else {
          inner2.classes.push("boxpad");
        }
        var topPad;
        var bottomPad;
        var ruleThickness = 0;
        if (/box/.test(label)) {
          ruleThickness = Math.max(
            options.fontMetrics().fboxrule,
            // default
            options.minRuleThickness
          );
          topPad = options.fontMetrics().fboxsep + (label === "colorbox" ? 0 : ruleThickness);
          bottomPad = topPad;
        } else if (label === "angl") {
          ruleThickness = Math.max(options.fontMetrics().defaultRuleThickness, options.minRuleThickness);
          topPad = 4 * ruleThickness;
          bottomPad = Math.max(0, 0.25 - inner2.depth);
        } else {
          topPad = isSingleChar ? 0.2 : 0;
          bottomPad = topPad;
        }
        img = stretchyEnclose(inner2, label, topPad, bottomPad, options);
        if (/fbox|boxed|fcolorbox/.test(label)) {
          img.style.borderStyle = "solid";
          img.style.borderWidth = makeEm(ruleThickness);
        } else if (label === "angl" && ruleThickness !== 0.049) {
          img.style.borderTopWidth = makeEm(ruleThickness);
          img.style.borderRightWidth = makeEm(ruleThickness);
        }
        imgShift = inner2.depth + bottomPad;
        if (group.backgroundColor) {
          img.style.backgroundColor = group.backgroundColor;
          if (group.borderColor) {
            img.style.borderColor = group.borderColor;
          }
        }
      }
      var vlist;
      if (group.backgroundColor) {
        vlist = makeVList({
          positionType: "individualShift",
          children: [
            // Put the color background behind inner;
            {
              type: "elem",
              elem: img,
              shift: imgShift
            },
            {
              type: "elem",
              elem: inner2,
              shift: 0
            }
          ]
        });
      } else {
        var classes = /cancel|phase/.test(label) ? ["svg-align"] : [];
        vlist = makeVList({
          positionType: "individualShift",
          children: [
            // Write the \cancel stroke on top of inner.
            {
              type: "elem",
              elem: inner2,
              shift: 0
            },
            {
              type: "elem",
              elem: img,
              shift: imgShift,
              wrapperClasses: classes
            }
          ]
        });
      }
      if (/cancel/.test(label)) {
        vlist.height = inner2.height;
        vlist.depth = inner2.depth;
      }
      if (/cancel/.test(label) && !isSingleChar) {
        return makeSpan(["mord", "cancel-lap"], [vlist], options);
      } else {
        return makeSpan(["mord"], [vlist], options);
      }
    };
    mathmlBuilder$6 = (group, options) => {
      var fboxsep;
      var node2 = new MathNode(group.label.includes("colorbox") ? "mpadded" : "menclose", [buildGroup2(group.body, options)]);
      switch (group.label) {
        case "\\cancel":
          node2.setAttribute("notation", "updiagonalstrike");
          break;
        case "\\bcancel":
          node2.setAttribute("notation", "downdiagonalstrike");
          break;
        case "\\phase":
          node2.setAttribute("notation", "phasorangle");
          break;
        case "\\sout":
          node2.setAttribute("notation", "horizontalstrike");
          break;
        case "\\fbox":
          node2.setAttribute("notation", "box");
          break;
        case "\\angl":
          node2.setAttribute("notation", "actuarial");
          break;
        case "\\fcolorbox":
        case "\\colorbox":
          fboxsep = options.fontMetrics().fboxsep * options.fontMetrics().ptPerEm;
          node2.setAttribute("width", "+" + 2 * fboxsep + "pt");
          node2.setAttribute("height", "+" + 2 * fboxsep + "pt");
          node2.setAttribute("lspace", fboxsep + "pt");
          node2.setAttribute("voffset", fboxsep + "pt");
          if (group.label === "\\fcolorbox") {
            var thk = Math.max(
              options.fontMetrics().fboxrule,
              // default
              options.minRuleThickness
            );
            node2.setAttribute("style", "border: " + makeEm(thk) + " solid " + group.borderColor);
          }
          break;
        case "\\xcancel":
          node2.setAttribute("notation", "updiagonalstrike downdiagonalstrike");
          break;
      }
      if (group.backgroundColor) {
        node2.setAttribute("mathbackground", group.backgroundColor);
      }
      return node2;
    };
    defineFunction({
      type: "enclose",
      names: ["\\colorbox"],
      props: {
        numArgs: 2,
        allowedInText: true,
        argTypes: ["color", "hbox"]
      },
      handler(_ref, args, optArgs) {
        var {
          parser,
          funcName
        } = _ref;
        var color = assertNodeType(args[0], "color-token").color;
        var body = args[1];
        return {
          type: "enclose",
          mode: parser.mode,
          label: funcName,
          backgroundColor: color,
          body
        };
      },
      htmlBuilder: htmlBuilder$7,
      mathmlBuilder: mathmlBuilder$6
    });
    defineFunction({
      type: "enclose",
      names: ["\\fcolorbox"],
      props: {
        numArgs: 3,
        allowedInText: true,
        argTypes: ["color", "color", "hbox"]
      },
      handler(_ref2, args, optArgs) {
        var {
          parser,
          funcName
        } = _ref2;
        var borderColor = assertNodeType(args[0], "color-token").color;
        var backgroundColor = assertNodeType(args[1], "color-token").color;
        var body = args[2];
        return {
          type: "enclose",
          mode: parser.mode,
          label: funcName,
          backgroundColor,
          borderColor,
          body
        };
      },
      htmlBuilder: htmlBuilder$7,
      mathmlBuilder: mathmlBuilder$6
    });
    defineFunction({
      type: "enclose",
      names: ["\\fbox"],
      props: {
        numArgs: 1,
        argTypes: ["hbox"],
        allowedInText: true
      },
      handler(_ref3, args) {
        var {
          parser
        } = _ref3;
        return {
          type: "enclose",
          mode: parser.mode,
          label: "\\fbox",
          body: args[0]
        };
      }
    });
    defineFunction({
      type: "enclose",
      names: ["\\cancel", "\\bcancel", "\\xcancel", "\\phase"],
      props: {
        numArgs: 1
      },
      handler(_ref4, args) {
        var {
          parser,
          funcName
        } = _ref4;
        var body = args[0];
        return {
          type: "enclose",
          mode: parser.mode,
          label: funcName,
          body
        };
      },
      htmlBuilder: htmlBuilder$7,
      mathmlBuilder: mathmlBuilder$6
    });
    defineFunction({
      type: "enclose",
      names: ["\\sout"],
      props: {
        numArgs: 1,
        allowedInText: true
      },
      handler(_ref5, args) {
        var {
          parser,
          funcName
        } = _ref5;
        if (parser.mode === "math") {
          parser.settings.reportNonstrict("mathVsSout", "LaTeX's \\sout works only in text mode");
        }
        var body = args[0];
        return {
          type: "enclose",
          mode: parser.mode,
          label: funcName,
          body
        };
      },
      htmlBuilder: htmlBuilder$7,
      mathmlBuilder: mathmlBuilder$6
    });
    defineFunction({
      type: "enclose",
      names: ["\\angl"],
      props: {
        numArgs: 1,
        argTypes: ["hbox"],
        allowedInText: false
      },
      handler(_ref6, args) {
        var {
          parser
        } = _ref6;
        return {
          type: "enclose",
          mode: parser.mode,
          label: "\\angl",
          body: args[0]
        };
      }
    });
    _environments = {};
    _macros = {};
    SourceLocation = class _SourceLocation {
      // End offset, zero-based exclusive.
      constructor(lexer, start, end) {
        this.lexer = void 0;
        this.start = void 0;
        this.end = void 0;
        this.lexer = lexer;
        this.start = start;
        this.end = end;
      }
      /**
       * Merges two `SourceLocation`s from location providers, given they are
       * provided in order of appearance.
       * - Returns the first one's location if only the first is provided.
       * - Returns a merged range of the first and the last if both are provided
       *   and their lexers match.
       * - Otherwise, returns null.
       */
      static range(first, second) {
        if (!second) {
          return first && first.loc;
        } else if (!first || !first.loc || !second.loc || first.loc.lexer !== second.loc.lexer) {
          return null;
        } else {
          return new _SourceLocation(first.loc.lexer, first.loc.start, second.loc.end);
        }
      }
    };
    Token = class _Token {
      // used in \noexpand
      constructor(text2, loc) {
        this.text = void 0;
        this.loc = void 0;
        this.noexpand = void 0;
        this.treatAsRelax = void 0;
        this.text = text2;
        this.loc = loc;
      }
      /**
       * Given a pair of tokens (this and endToken), compute a `Token` encompassing
       * the whole input range enclosed by these two.
       */
      range(endToken, text2) {
        return new _Token(text2, SourceLocation.range(this, endToken));
      }
    };
    validateAmsEnvironmentContext = (context) => {
      var settings2 = context.parser.settings;
      if (!settings2.displayMode) {
        throw new ParseError("{" + context.envName + "} can be used only in display mode.");
      }
    };
    gatherEnvironments = /* @__PURE__ */ new Set(["gather", "gather*"]);
    htmlBuilder$6 = function htmlBuilder(group, options) {
      var r;
      var c;
      var nr = group.body.length;
      var hLinesBeforeRow = group.hLinesBeforeRow;
      var nc = 0;
      var body = new Array(nr);
      var hlines = [];
      var ruleThickness = Math.max(
        // From LaTeX \showthe\arrayrulewidth. Equals 0.04 em.
        options.fontMetrics().arrayRuleWidth,
        options.minRuleThickness
      );
      var pt = 1 / options.fontMetrics().ptPerEm;
      var arraycolsep = 5 * pt;
      if (group.colSeparationType && group.colSeparationType === "small") {
        var localMultiplier = options.havingStyle(Style$1.SCRIPT).sizeMultiplier;
        arraycolsep = 0.2778 * (localMultiplier / options.sizeMultiplier);
      }
      var baselineskip = group.colSeparationType === "CD" ? calculateSize({
        number: 3,
        unit: "ex"
      }, options) : 12 * pt;
      var jot = 3 * pt;
      var arrayskip = group.arraystretch * baselineskip;
      var arstrutHeight = 0.7 * arrayskip;
      var arstrutDepth = 0.3 * arrayskip;
      var totalHeight = 0;
      function setHLinePos(hlinesInGap) {
        for (var i2 = 0; i2 < hlinesInGap.length; ++i2) {
          if (i2 > 0) {
            totalHeight += 0.25;
          }
          hlines.push({
            pos: totalHeight,
            isDashed: hlinesInGap[i2]
          });
        }
      }
      setHLinePos(hLinesBeforeRow[0]);
      for (r = 0; r < group.body.length; ++r) {
        var inrow = group.body[r];
        var height = arstrutHeight;
        var depth = arstrutDepth;
        if (nc < inrow.length) {
          nc = inrow.length;
        }
        var outrow = {
          cells: new Array(inrow.length),
          height: 0,
          depth: 0,
          pos: 0
        };
        for (c = 0; c < inrow.length; ++c) {
          var elt = buildGroup$1(inrow[c], options);
          if (depth < elt.depth) {
            depth = elt.depth;
          }
          if (height < elt.height) {
            height = elt.height;
          }
          outrow.cells[c] = elt;
        }
        var rowGap = group.rowGaps[r];
        var gap = 0;
        if (rowGap) {
          gap = calculateSize(rowGap, options);
          if (gap > 0) {
            gap += arstrutDepth;
            if (depth < gap) {
              depth = gap;
            }
            gap = 0;
          }
        }
        if (group.addJot && r < group.body.length - 1) {
          depth += jot;
        }
        outrow.height = height;
        outrow.depth = depth;
        totalHeight += height;
        outrow.pos = totalHeight;
        totalHeight += depth + gap;
        body[r] = outrow;
        setHLinePos(hLinesBeforeRow[r + 1]);
      }
      var offset = totalHeight / 2 + options.fontMetrics().axisHeight;
      var colDescriptions = group.cols || [];
      var cols = [];
      var colSep;
      var colDescrNum;
      var tagSpans = [];
      if (group.tags && group.tags.some((tag2) => tag2)) {
        for (r = 0; r < nr; ++r) {
          var rw = body[r];
          var shift = rw.pos - offset;
          var tag = group.tags[r];
          var tagSpan = void 0;
          if (tag === true) {
            tagSpan = makeSpan(["eqn-num"], [], options);
          } else if (tag === false) {
            tagSpan = makeSpan([], [], options);
          } else {
            tagSpan = makeSpan([], buildExpression$1(tag, options, true), options);
          }
          tagSpan.depth = rw.depth;
          tagSpan.height = rw.height;
          tagSpans.push({
            type: "elem",
            elem: tagSpan,
            shift
          });
        }
      }
      for (
        c = 0, colDescrNum = 0;
        // Continue while either there are more columns or more column
        // descriptions, so trailing separators don't get lost.
        c < nc || colDescrNum < colDescriptions.length;
        ++c, ++colDescrNum
      ) {
        var _colDescr3;
        var colDescr = colDescriptions[colDescrNum];
        var firstSeparator = true;
        while (((_colDescr = colDescr) == null ? void 0 : _colDescr.type) === "separator") {
          var _colDescr;
          if (!firstSeparator) {
            colSep = makeSpan(["arraycolsep"], []);
            colSep.style.width = makeEm(options.fontMetrics().doubleRuleSep);
            cols.push(colSep);
          }
          if (colDescr.separator === "|" || colDescr.separator === ":") {
            var lineType = colDescr.separator === "|" ? "solid" : "dashed";
            var separator = makeSpan(["vertical-separator"], [], options);
            separator.style.height = makeEm(totalHeight);
            separator.style.borderRightWidth = makeEm(ruleThickness);
            separator.style.borderRightStyle = lineType;
            separator.style.margin = "0 " + makeEm(-ruleThickness / 2);
            var _shift = totalHeight - offset;
            if (_shift) {
              separator.style.verticalAlign = makeEm(-_shift);
            }
            cols.push(separator);
          } else {
            throw new ParseError("Invalid separator type: " + colDescr.separator);
          }
          colDescrNum++;
          colDescr = colDescriptions[colDescrNum];
          firstSeparator = false;
        }
        if (c >= nc) {
          continue;
        }
        var sepwidth = void 0;
        if (c > 0 || group.hskipBeforeAndAfter) {
          var _colDescr$pregap, _colDescr2;
          sepwidth = (_colDescr$pregap = (_colDescr2 = colDescr) == null ? void 0 : _colDescr2.pregap) != null ? _colDescr$pregap : arraycolsep;
          if (sepwidth !== 0) {
            colSep = makeSpan(["arraycolsep"], []);
            colSep.style.width = makeEm(sepwidth);
            cols.push(colSep);
          }
        }
        var colElems = [];
        for (r = 0; r < nr; ++r) {
          var row = body[r];
          var elem = row.cells[c];
          if (!elem) {
            continue;
          }
          var _shift2 = row.pos - offset;
          elem.depth = row.depth;
          elem.height = row.height;
          colElems.push({
            type: "elem",
            elem,
            shift: _shift2
          });
        }
        var colVList = makeVList({
          positionType: "individualShift",
          children: colElems
        });
        var colSpan = makeSpan(["col-align-" + (((_colDescr3 = colDescr) == null ? void 0 : _colDescr3.align) || "c")], [colVList]);
        cols.push(colSpan);
        if (c < nc - 1 || group.hskipBeforeAndAfter) {
          var _colDescr$postgap, _colDescr4;
          sepwidth = (_colDescr$postgap = (_colDescr4 = colDescr) == null ? void 0 : _colDescr4.postgap) != null ? _colDescr$postgap : arraycolsep;
          if (sepwidth !== 0) {
            colSep = makeSpan(["arraycolsep"], []);
            colSep.style.width = makeEm(sepwidth);
            cols.push(colSep);
          }
        }
      }
      var tableBody = makeSpan(["mtable"], cols);
      if (hlines.length > 0) {
        var line = makeLineSpan("hline", options, ruleThickness);
        var dashes = makeLineSpan("hdashline", options, ruleThickness);
        var vListElems = [{
          type: "elem",
          elem: tableBody,
          shift: 0
        }];
        while (hlines.length > 0) {
          var hline = hlines.pop();
          var lineShift = hline.pos - offset;
          if (hline.isDashed) {
            vListElems.push({
              type: "elem",
              elem: dashes,
              shift: lineShift
            });
          } else {
            vListElems.push({
              type: "elem",
              elem: line,
              shift: lineShift
            });
          }
        }
        tableBody = makeVList({
          positionType: "individualShift",
          children: vListElems
        });
      }
      if (tagSpans.length === 0) {
        return makeSpan(["mord"], [tableBody], options);
      } else {
        var eqnNumCol = makeVList({
          positionType: "individualShift",
          children: tagSpans
        });
        var tagCol = makeSpan(["tag"], [eqnNumCol], options);
        return makeFragment([tableBody, tagCol]);
      }
    };
    alignMap = {
      c: "center ",
      l: "left ",
      r: "right "
    };
    mathmlBuilder$5 = function mathmlBuilder(group, options) {
      var tbl = [];
      var glue = new MathNode("mtd", [], ["mtr-glue"]);
      var tag = new MathNode("mtd", [], ["mml-eqn-num"]);
      for (var i2 = 0; i2 < group.body.length; i2++) {
        var rw = group.body[i2];
        var row = [];
        for (var j2 = 0; j2 < rw.length; j2++) {
          row.push(new MathNode("mtd", [buildGroup2(rw[j2], options)]));
        }
        if (group.tags && group.tags[i2]) {
          row.unshift(glue);
          row.push(glue);
          if (group.leqno) {
            row.unshift(tag);
          } else {
            row.push(tag);
          }
        }
        tbl.push(new MathNode("mtr", row));
      }
      var table = new MathNode("mtable", tbl);
      var gap = group.arraystretch === 0.5 ? 0.1 : 0.16 + group.arraystretch - 1 + (group.addJot ? 0.09 : 0);
      table.setAttribute("rowspacing", makeEm(gap));
      var menclose = "";
      var align = "";
      if (group.cols && group.cols.length > 0) {
        var cols = group.cols;
        var columnLines = "";
        var prevTypeWasAlign = false;
        var iStart = 0;
        var iEnd = cols.length;
        if (cols[0].type === "separator") {
          menclose += "top ";
          iStart = 1;
        }
        if (cols[cols.length - 1].type === "separator") {
          menclose += "bottom ";
          iEnd -= 1;
        }
        for (var _i6 = iStart; _i6 < iEnd; _i6++) {
          var col = cols[_i6];
          if (col.type === "align") {
            align += alignMap[col.align];
            if (prevTypeWasAlign) {
              columnLines += "none ";
            }
            prevTypeWasAlign = true;
          } else if (col.type === "separator") {
            if (prevTypeWasAlign) {
              columnLines += col.separator === "|" ? "solid " : "dashed ";
              prevTypeWasAlign = false;
            }
          }
        }
        table.setAttribute("columnalign", align.trim());
        if (/[sd]/.test(columnLines)) {
          table.setAttribute("columnlines", columnLines.trim());
        }
      }
      if (group.colSeparationType === "align") {
        var _cols = group.cols || [];
        var spacing3 = "";
        for (var _i22 = 1; _i22 < _cols.length; _i22++) {
          spacing3 += _i22 % 2 ? "0em " : "1em ";
        }
        table.setAttribute("columnspacing", spacing3.trim());
      } else if (group.colSeparationType === "alignat" || group.colSeparationType === "gather") {
        table.setAttribute("columnspacing", "0em");
      } else if (group.colSeparationType === "small") {
        table.setAttribute("columnspacing", "0.2778em");
      } else if (group.colSeparationType === "CD") {
        table.setAttribute("columnspacing", "0.5em");
      } else {
        table.setAttribute("columnspacing", "1em");
      }
      var rowLines = "";
      var hlines = group.hLinesBeforeRow;
      menclose += hlines[0].length > 0 ? "left " : "";
      menclose += hlines[hlines.length - 1].length > 0 ? "right " : "";
      for (var _i32 = 1; _i32 < hlines.length - 1; _i32++) {
        rowLines += hlines[_i32].length === 0 ? "none " : hlines[_i32][0] ? "dashed " : "solid ";
      }
      if (/[sd]/.test(rowLines)) {
        table.setAttribute("rowlines", rowLines.trim());
      }
      if (menclose !== "") {
        table = new MathNode("menclose", [table]);
        table.setAttribute("notation", menclose.trim());
      }
      if (group.arraystretch && group.arraystretch < 1) {
        table = new MathNode("mstyle", [table]);
        table.setAttribute("scriptlevel", "1");
      }
      return table;
    };
    alignedHandler = function alignedHandler2(context, args) {
      if (!context.envName.includes("ed")) {
        validateAmsEnvironmentContext(context);
      }
      var cols = [];
      var separationType = context.envName.includes("at") ? "alignat" : "align";
      var isSplit = context.envName === "split";
      var res = parseArray(context.parser, {
        cols,
        addJot: true,
        autoTag: isSplit ? void 0 : getAutoTag(context.envName),
        emptySingleRow: true,
        colSeparationType: separationType,
        maxNumCols: isSplit ? 2 : void 0,
        leqno: context.parser.settings.leqno
      }, "display");
      var numMaths = 0;
      var numCols = 0;
      var emptyGroup = {
        type: "ordgroup",
        mode: context.mode,
        body: []
      };
      if (args[0] && args[0].type === "ordgroup") {
        var arg0 = "";
        for (var i2 = 0; i2 < args[0].body.length; i2++) {
          var textord2 = assertNodeType(args[0].body[i2], "textord");
          arg0 += textord2.text;
        }
        numMaths = Number(arg0);
        numCols = numMaths * 2;
      }
      var isAligned = !numCols;
      res.body.forEach(function(row) {
        for (var _i42 = 1; _i42 < row.length; _i42 += 2) {
          var styling = assertNodeType(row[_i42], "styling");
          var ordgroup = assertNodeType(styling.body[0], "ordgroup");
          ordgroup.body.unshift(emptyGroup);
        }
        if (!isAligned) {
          var curMaths = row.length / 2;
          if (numMaths < curMaths) {
            throw new ParseError("Too many math in a row: " + ("expected " + numMaths + ", but got " + curMaths), row[0]);
          }
        } else if (numCols < row.length) {
          numCols = row.length;
        }
      });
      for (var _i52 = 0; _i52 < numCols; ++_i52) {
        var align = "r";
        var pregap = 0;
        if (_i52 % 2 === 1) {
          align = "l";
        } else if (_i52 > 0 && isAligned) {
          pregap = 1;
        }
        cols[_i52] = {
          type: "align",
          align,
          pregap,
          postgap: 0
        };
      }
      res.colSeparationType = isAligned ? "align" : "alignat";
      return res;
    };
    defineEnvironment({
      type: "array",
      names: ["array", "darray"],
      props: {
        numArgs: 1
      },
      handler(context, args) {
        var symNode = checkSymbolNodeType(args[0]);
        var colalign = symNode ? [args[0]] : assertNodeType(args[0], "ordgroup").body;
        var cols = colalign.map(function(nde) {
          var node2 = assertSymbolNodeType(nde);
          var ca = node2.text;
          if ("lcr".includes(ca)) {
            return {
              type: "align",
              align: ca
            };
          } else if (ca === "|") {
            return {
              type: "separator",
              separator: "|"
            };
          } else if (ca === ":") {
            return {
              type: "separator",
              separator: ":"
            };
          }
          throw new ParseError("Unknown column alignment: " + ca, nde);
        });
        var res = {
          cols,
          hskipBeforeAndAfter: true,
          // \@preamble in lttab.dtx
          maxNumCols: cols.length
        };
        return parseArray(context.parser, res, dCellStyle(context.envName));
      },
      htmlBuilder: htmlBuilder$6,
      mathmlBuilder: mathmlBuilder$5
    });
    defineEnvironment({
      type: "array",
      names: ["matrix", "pmatrix", "bmatrix", "Bmatrix", "vmatrix", "Vmatrix", "matrix*", "pmatrix*", "bmatrix*", "Bmatrix*", "vmatrix*", "Vmatrix*"],
      props: {
        numArgs: 0
      },
      handler(context) {
        var delimiters2 = {
          "matrix": null,
          "pmatrix": ["(", ")"],
          "bmatrix": ["[", "]"],
          "Bmatrix": ["\\{", "\\}"],
          "vmatrix": ["|", "|"],
          "Vmatrix": ["\\Vert", "\\Vert"]
        }[context.envName.replace("*", "")];
        var colAlign = "c";
        var payload = {
          hskipBeforeAndAfter: false,
          cols: [{
            type: "align",
            align: colAlign
          }]
        };
        if (context.envName.charAt(context.envName.length - 1) === "*") {
          var parser = context.parser;
          parser.consumeSpaces();
          if (parser.fetch().text === "[") {
            parser.consume();
            parser.consumeSpaces();
            colAlign = parser.fetch().text;
            if (!"lcr".includes(colAlign)) {
              throw new ParseError("Expected l or c or r", parser.nextToken);
            }
            parser.consume();
            parser.consumeSpaces();
            parser.expect("]");
            parser.consume();
            payload.cols = [{
              type: "align",
              align: colAlign
            }];
          }
        }
        var res = parseArray(context.parser, payload, dCellStyle(context.envName));
        var numCols = Math.max(0, ...res.body.map((row) => row.length));
        res.cols = new Array(numCols).fill({
          type: "align",
          align: colAlign
        });
        return delimiters2 ? {
          type: "leftright",
          mode: context.mode,
          body: [res],
          left: delimiters2[0],
          right: delimiters2[1],
          rightColor: void 0
          // \right uninfluenced by \color in array
        } : res;
      },
      htmlBuilder: htmlBuilder$6,
      mathmlBuilder: mathmlBuilder$5
    });
    defineEnvironment({
      type: "array",
      names: ["smallmatrix"],
      props: {
        numArgs: 0
      },
      handler(context) {
        var payload = {
          arraystretch: 0.5
        };
        var res = parseArray(context.parser, payload, "script");
        res.colSeparationType = "small";
        return res;
      },
      htmlBuilder: htmlBuilder$6,
      mathmlBuilder: mathmlBuilder$5
    });
    defineEnvironment({
      type: "array",
      names: ["subarray"],
      props: {
        numArgs: 1
      },
      handler(context, args) {
        var symNode = checkSymbolNodeType(args[0]);
        var colalign = symNode ? [args[0]] : assertNodeType(args[0], "ordgroup").body;
        var cols = colalign.map(function(nde) {
          var node2 = assertSymbolNodeType(nde);
          var ca = node2.text;
          if ("lc".includes(ca)) {
            return {
              type: "align",
              align: ca
            };
          }
          throw new ParseError("Unknown column alignment: " + ca, nde);
        });
        if (cols.length > 1) {
          throw new ParseError("{subarray} can contain only one column");
        }
        var payload = {
          cols,
          hskipBeforeAndAfter: false,
          arraystretch: 0.5
        };
        var res = parseArray(context.parser, payload, "script");
        if (res.body.length > 0 && res.body[0].length > 1) {
          throw new ParseError("{subarray} can contain only one column");
        }
        return res;
      },
      htmlBuilder: htmlBuilder$6,
      mathmlBuilder: mathmlBuilder$5
    });
    defineEnvironment({
      type: "array",
      names: ["cases", "dcases", "rcases", "drcases"],
      props: {
        numArgs: 0
      },
      handler(context) {
        var payload = {
          arraystretch: 1.2,
          cols: [{
            type: "align",
            align: "l",
            pregap: 0,
            // TODO(kevinb) get the current style.
            // For now we use the metrics for TEXT style which is what we were
            // doing before.  Before attempting to get the current style we
            // should look at TeX's behavior especially for \over and matrices.
            postgap: 1
            /* 1em quad */
          }, {
            type: "align",
            align: "l",
            pregap: 0,
            postgap: 0
          }]
        };
        var res = parseArray(context.parser, payload, dCellStyle(context.envName));
        return {
          type: "leftright",
          mode: context.mode,
          body: [res],
          left: context.envName.includes("r") ? "." : "\\{",
          right: context.envName.includes("r") ? "\\}" : ".",
          rightColor: void 0
        };
      },
      htmlBuilder: htmlBuilder$6,
      mathmlBuilder: mathmlBuilder$5
    });
    defineEnvironment({
      type: "array",
      names: ["align", "align*", "aligned", "split"],
      props: {
        numArgs: 0
      },
      handler: alignedHandler,
      htmlBuilder: htmlBuilder$6,
      mathmlBuilder: mathmlBuilder$5
    });
    defineEnvironment({
      type: "array",
      names: ["gathered", "gather", "gather*"],
      props: {
        numArgs: 0
      },
      handler(context) {
        if (gatherEnvironments.has(context.envName)) {
          validateAmsEnvironmentContext(context);
        }
        var res = {
          cols: [{
            type: "align",
            align: "c"
          }],
          addJot: true,
          colSeparationType: "gather",
          autoTag: getAutoTag(context.envName),
          emptySingleRow: true,
          leqno: context.parser.settings.leqno
        };
        return parseArray(context.parser, res, "display");
      },
      htmlBuilder: htmlBuilder$6,
      mathmlBuilder: mathmlBuilder$5
    });
    defineEnvironment({
      type: "array",
      names: ["alignat", "alignat*", "alignedat"],
      props: {
        numArgs: 1
      },
      handler: alignedHandler,
      htmlBuilder: htmlBuilder$6,
      mathmlBuilder: mathmlBuilder$5
    });
    defineEnvironment({
      type: "array",
      names: ["equation", "equation*"],
      props: {
        numArgs: 0
      },
      handler(context) {
        validateAmsEnvironmentContext(context);
        var res = {
          autoTag: getAutoTag(context.envName),
          emptySingleRow: true,
          singleRow: true,
          maxNumCols: 1,
          leqno: context.parser.settings.leqno
        };
        return parseArray(context.parser, res, "display");
      },
      htmlBuilder: htmlBuilder$6,
      mathmlBuilder: mathmlBuilder$5
    });
    defineEnvironment({
      type: "array",
      names: ["CD"],
      props: {
        numArgs: 0
      },
      handler(context) {
        validateAmsEnvironmentContext(context);
        return parseCD(context.parser);
      },
      htmlBuilder: htmlBuilder$6,
      mathmlBuilder: mathmlBuilder$5
    });
    defineMacro("\\nonumber", "\\gdef\\@eqnsw{0}");
    defineMacro("\\notag", "\\nonumber");
    defineFunction({
      type: "text",
      // Doesn't matter what this is.
      names: ["\\hline", "\\hdashline"],
      props: {
        numArgs: 0,
        allowedInText: true,
        allowedInMath: true
      },
      handler(context, args) {
        throw new ParseError(context.funcName + " valid only within array environment");
      }
    });
    environments = _environments;
    defineFunction({
      type: "environment",
      names: ["\\begin", "\\end"],
      props: {
        numArgs: 1,
        argTypes: ["text"]
      },
      handler(_ref, args) {
        var {
          parser,
          funcName
        } = _ref;
        var nameGroup = args[0];
        if (nameGroup.type !== "ordgroup") {
          throw new ParseError("Invalid environment name", nameGroup);
        }
        var envName = "";
        for (var i2 = 0; i2 < nameGroup.body.length; ++i2) {
          envName += assertNodeType(nameGroup.body[i2], "textord").text;
        }
        if (funcName === "\\begin") {
          if (!environments.hasOwnProperty(envName)) {
            throw new ParseError("No such environment: " + envName, nameGroup);
          }
          var env = environments[envName];
          var {
            args: _args,
            optArgs
          } = parser.parseArguments("\\begin{" + envName + "}", env);
          var context = {
            mode: parser.mode,
            envName,
            parser
          };
          var result = env.handler(context, _args, optArgs);
          parser.expect("\\end", false);
          var endNameToken = parser.nextToken;
          var end = assertNodeType(parser.parseFunction(), "environment");
          if (end.name !== envName) {
            throw new ParseError("Mismatch: \\begin{" + envName + "} matched by \\end{" + end.name + "}", endNameToken);
          }
          return result;
        }
        return {
          type: "environment",
          mode: parser.mode,
          name: envName,
          nameGroup
        };
      }
    });
    htmlBuilder$5 = (group, options) => {
      var font = group.font;
      var newOptions = options.withFont(font);
      return buildGroup$1(group.body, newOptions);
    };
    mathmlBuilder$4 = (group, options) => {
      var font = group.font;
      var newOptions = options.withFont(font);
      return buildGroup2(group.body, newOptions);
    };
    fontAliases = {
      "\\Bbb": "\\mathbb",
      "\\bold": "\\mathbf",
      "\\frak": "\\mathfrak"
    };
    defineFunction({
      type: "font",
      names: [
        // styles, except \boldsymbol defined below
        "\\mathrm",
        "\\mathit",
        "\\mathbf",
        "\\mathnormal",
        "\\mathsfit",
        // families
        "\\mathbb",
        "\\mathcal",
        "\\mathfrak",
        "\\mathscr",
        "\\mathsf",
        "\\mathtt",
        // aliases, except \bm defined below
        "\\Bbb",
        "\\bold",
        "\\frak"
      ],
      props: {
        numArgs: 1,
        allowedInArgument: true
      },
      handler: (_ref, args) => {
        var {
          parser,
          funcName
        } = _ref;
        var body = normalizeArgument(args[0]);
        var func = funcName;
        if (func in fontAliases) {
          func = fontAliases[func];
        }
        return {
          type: "font",
          mode: parser.mode,
          font: func.slice(1),
          body
        };
      },
      htmlBuilder: htmlBuilder$5,
      mathmlBuilder: mathmlBuilder$4
    });
    defineFunction({
      type: "mclass",
      names: ["\\boldsymbol", "\\bm"],
      props: {
        numArgs: 1
      },
      handler: (_ref2, args) => {
        var {
          parser
        } = _ref2;
        var body = args[0];
        return {
          type: "mclass",
          mode: parser.mode,
          mclass: binrelClass(body),
          body: [{
            type: "font",
            mode: parser.mode,
            font: "boldsymbol",
            body
          }],
          isCharacterBox: isCharacterBox(body)
        };
      }
    });
    defineFunction({
      type: "font",
      names: ["\\rm", "\\sf", "\\tt", "\\bf", "\\it", "\\cal"],
      props: {
        numArgs: 0,
        allowedInText: true
      },
      handler: (_ref3, args) => {
        var {
          parser,
          funcName,
          breakOnTokenText
        } = _ref3;
        var {
          mode
        } = parser;
        var body = parser.parseExpression(true, breakOnTokenText);
        return {
          type: "font",
          mode,
          font: "math" + funcName.slice(1),
          body: {
            type: "ordgroup",
            mode: parser.mode,
            body
          }
        };
      },
      htmlBuilder: htmlBuilder$5,
      mathmlBuilder: mathmlBuilder$4
    });
    htmlBuilder$4 = (group, options) => {
      var style = options.style;
      var nstyle = style.fracNum();
      var dstyle = style.fracDen();
      var newOptions;
      newOptions = options.havingStyle(nstyle);
      var numerm = buildGroup$1(group.numer, newOptions, options);
      if (group.continued) {
        var hStrut = 8.5 / options.fontMetrics().ptPerEm;
        var dStrut = 3.5 / options.fontMetrics().ptPerEm;
        numerm.height = numerm.height < hStrut ? hStrut : numerm.height;
        numerm.depth = numerm.depth < dStrut ? dStrut : numerm.depth;
      }
      newOptions = options.havingStyle(dstyle);
      var denomm = buildGroup$1(group.denom, newOptions, options);
      var rule;
      var ruleWidth;
      var ruleSpacing;
      if (group.hasBarLine) {
        if (group.barSize) {
          ruleWidth = calculateSize(group.barSize, options);
          rule = makeLineSpan("frac-line", options, ruleWidth);
        } else {
          rule = makeLineSpan("frac-line", options);
        }
        ruleWidth = rule.height;
        ruleSpacing = rule.height;
      } else {
        rule = null;
        ruleWidth = 0;
        ruleSpacing = options.fontMetrics().defaultRuleThickness;
      }
      var numShift;
      var clearance;
      var denomShift;
      if (style.size === Style$1.DISPLAY.size) {
        numShift = options.fontMetrics().num1;
        if (ruleWidth > 0) {
          clearance = 3 * ruleSpacing;
        } else {
          clearance = 7 * ruleSpacing;
        }
        denomShift = options.fontMetrics().denom1;
      } else {
        if (ruleWidth > 0) {
          numShift = options.fontMetrics().num2;
          clearance = ruleSpacing;
        } else {
          numShift = options.fontMetrics().num3;
          clearance = 3 * ruleSpacing;
        }
        denomShift = options.fontMetrics().denom2;
      }
      var frac;
      if (!rule) {
        var candidateClearance = numShift - numerm.depth - (denomm.height - denomShift);
        if (candidateClearance < clearance) {
          numShift += 0.5 * (clearance - candidateClearance);
          denomShift += 0.5 * (clearance - candidateClearance);
        }
        frac = makeVList({
          positionType: "individualShift",
          children: [{
            type: "elem",
            elem: denomm,
            shift: denomShift
          }, {
            type: "elem",
            elem: numerm,
            shift: -numShift
          }]
        });
      } else {
        var axisHeight = options.fontMetrics().axisHeight;
        if (numShift - numerm.depth - (axisHeight + 0.5 * ruleWidth) < clearance) {
          numShift += clearance - (numShift - numerm.depth - (axisHeight + 0.5 * ruleWidth));
        }
        if (axisHeight - 0.5 * ruleWidth - (denomm.height - denomShift) < clearance) {
          denomShift += clearance - (axisHeight - 0.5 * ruleWidth - (denomm.height - denomShift));
        }
        var midShift = -(axisHeight - 0.5 * ruleWidth);
        frac = makeVList({
          positionType: "individualShift",
          children: [{
            type: "elem",
            elem: denomm,
            shift: denomShift
          }, {
            type: "elem",
            elem: rule,
            shift: midShift
          }, {
            type: "elem",
            elem: numerm,
            shift: -numShift
          }]
        });
      }
      newOptions = options.havingStyle(style);
      frac.height *= newOptions.sizeMultiplier / options.sizeMultiplier;
      frac.depth *= newOptions.sizeMultiplier / options.sizeMultiplier;
      var delimSize;
      if (style.size === Style$1.DISPLAY.size) {
        delimSize = options.fontMetrics().delim1;
      } else if (style.size === Style$1.SCRIPTSCRIPT.size) {
        delimSize = options.havingStyle(Style$1.SCRIPT).fontMetrics().delim2;
      } else {
        delimSize = options.fontMetrics().delim2;
      }
      var leftDelim;
      var rightDelim;
      if (group.leftDelim == null) {
        leftDelim = makeNullDelimiter(options, ["mopen"]);
      } else {
        leftDelim = makeCustomSizedDelim(group.leftDelim, delimSize, true, options.havingStyle(style), group.mode, ["mopen"]);
      }
      if (group.continued) {
        rightDelim = makeSpan([]);
      } else if (group.rightDelim == null) {
        rightDelim = makeNullDelimiter(options, ["mclose"]);
      } else {
        rightDelim = makeCustomSizedDelim(group.rightDelim, delimSize, true, options.havingStyle(style), group.mode, ["mclose"]);
      }
      return makeSpan(["mord"].concat(newOptions.sizingClasses(options)), [leftDelim, makeSpan(["mfrac"], [frac]), rightDelim], options);
    };
    mathmlBuilder$3 = (group, options) => {
      var node2 = new MathNode("mfrac", [buildGroup2(group.numer, options), buildGroup2(group.denom, options)]);
      if (!group.hasBarLine) {
        node2.setAttribute("linethickness", "0px");
      } else if (group.barSize) {
        var ruleWidth = calculateSize(group.barSize, options);
        node2.setAttribute("linethickness", makeEm(ruleWidth));
      }
      if (group.leftDelim != null || group.rightDelim != null) {
        var withDelims = [];
        if (group.leftDelim != null) {
          var leftOp = new MathNode("mo", [new TextNode(group.leftDelim.replace("\\", ""))]);
          leftOp.setAttribute("fence", "true");
          withDelims.push(leftOp);
        }
        withDelims.push(node2);
        if (group.rightDelim != null) {
          var rightOp = new MathNode("mo", [new TextNode(group.rightDelim.replace("\\", ""))]);
          rightOp.setAttribute("fence", "true");
          withDelims.push(rightOp);
        }
        return makeRow(withDelims);
      }
      return node2;
    };
    wrapWithStyle = (frac, style) => {
      if (!style) {
        return frac;
      }
      var wrapper = {
        type: "styling",
        mode: frac.mode,
        style,
        body: [frac]
      };
      return wrapper;
    };
    defineFunction({
      type: "genfrac",
      names: [
        "\\cfrac",
        "\\dfrac",
        "\\frac",
        "\\tfrac",
        "\\dbinom",
        "\\binom",
        "\\tbinom",
        "\\\\atopfrac",
        // can’t be entered directly
        "\\\\bracefrac",
        "\\\\brackfrac"
        // ditto
      ],
      props: {
        numArgs: 2,
        allowedInArgument: true
      },
      handler: (_ref, args) => {
        var {
          parser,
          funcName
        } = _ref;
        var numer = args[0];
        var denom = args[1];
        var hasBarLine;
        var leftDelim = null;
        var rightDelim = null;
        switch (funcName) {
          case "\\cfrac":
          case "\\dfrac":
          case "\\frac":
          case "\\tfrac":
            hasBarLine = true;
            break;
          case "\\\\atopfrac":
            hasBarLine = false;
            break;
          case "\\dbinom":
          case "\\binom":
          case "\\tbinom":
            hasBarLine = false;
            leftDelim = "(";
            rightDelim = ")";
            break;
          case "\\\\bracefrac":
            hasBarLine = false;
            leftDelim = "\\{";
            rightDelim = "\\}";
            break;
          case "\\\\brackfrac":
            hasBarLine = false;
            leftDelim = "[";
            rightDelim = "]";
            break;
          default:
            throw new Error("Unrecognized genfrac command");
        }
        var continued = funcName === "\\cfrac";
        var style = null;
        if (continued || funcName.startsWith("\\d")) {
          style = "display";
        } else if (funcName.startsWith("\\t")) {
          style = "text";
        }
        return wrapWithStyle({
          type: "genfrac",
          mode: parser.mode,
          numer,
          denom,
          continued,
          hasBarLine,
          leftDelim,
          rightDelim,
          barSize: null
        }, style);
      },
      htmlBuilder: htmlBuilder$4,
      mathmlBuilder: mathmlBuilder$3
    });
    defineFunction({
      type: "infix",
      names: ["\\over", "\\choose", "\\atop", "\\brace", "\\brack"],
      props: {
        numArgs: 0,
        infix: true
      },
      handler(_ref2) {
        var {
          parser,
          funcName,
          token
        } = _ref2;
        var replaceWith;
        switch (funcName) {
          case "\\over":
            replaceWith = "\\frac";
            break;
          case "\\choose":
            replaceWith = "\\binom";
            break;
          case "\\atop":
            replaceWith = "\\\\atopfrac";
            break;
          case "\\brace":
            replaceWith = "\\\\bracefrac";
            break;
          case "\\brack":
            replaceWith = "\\\\brackfrac";
            break;
          default:
            throw new Error("Unrecognized infix genfrac command");
        }
        return {
          type: "infix",
          mode: parser.mode,
          replaceWith,
          token
        };
      }
    });
    stylArray = ["display", "text", "script", "scriptscript"];
    delimFromValue = function delimFromValue2(delimString) {
      var delim = null;
      if (delimString.length > 0) {
        delim = delimString;
        delim = delim === "." ? null : delim;
      }
      return delim;
    };
    defineFunction({
      type: "genfrac",
      names: ["\\genfrac"],
      props: {
        numArgs: 6,
        allowedInArgument: true,
        argTypes: ["math", "math", "size", "text", "math", "math"]
      },
      handler(_ref3, args) {
        var {
          parser
        } = _ref3;
        var numer = args[4];
        var denom = args[5];
        var leftNode = normalizeArgument(args[0]);
        var leftDelim = leftNode.type === "atom" && leftNode.family === "open" ? delimFromValue(leftNode.text) : null;
        var rightNode = normalizeArgument(args[1]);
        var rightDelim = rightNode.type === "atom" && rightNode.family === "close" ? delimFromValue(rightNode.text) : null;
        var barNode = assertNodeType(args[2], "size");
        var hasBarLine;
        var barSize = null;
        if (barNode.isBlank) {
          hasBarLine = true;
        } else {
          barSize = barNode.value;
          hasBarLine = barSize.number > 0;
        }
        var size = null;
        var styl = args[3];
        if (styl.type === "ordgroup") {
          if (styl.body.length > 0) {
            var textOrd = assertNodeType(styl.body[0], "textord");
            size = stylArray[Number(textOrd.text)];
          }
        } else {
          styl = assertNodeType(styl, "textord");
          size = stylArray[Number(styl.text)];
        }
        return wrapWithStyle({
          type: "genfrac",
          mode: parser.mode,
          numer,
          denom,
          continued: false,
          hasBarLine,
          barSize,
          leftDelim,
          rightDelim
        }, size);
      }
    });
    defineFunction({
      type: "infix",
      names: ["\\above"],
      props: {
        numArgs: 1,
        argTypes: ["size"],
        infix: true
      },
      handler(_ref4, args) {
        var {
          parser,
          funcName,
          token
        } = _ref4;
        return {
          type: "infix",
          mode: parser.mode,
          replaceWith: "\\\\abovefrac",
          size: assertNodeType(args[0], "size").value,
          token
        };
      }
    });
    defineFunction({
      type: "genfrac",
      names: ["\\\\abovefrac"],
      props: {
        numArgs: 3,
        argTypes: ["math", "size", "math"]
      },
      handler: (_ref5, args) => {
        var {
          parser,
          funcName
        } = _ref5;
        var numer = args[0];
        var barSize = assertNodeType(args[1], "infix").size;
        if (!barSize) {
          throw new Error("\\\\abovefrac expected size, but got " + String(barSize));
        }
        var denom = args[2];
        var hasBarLine = barSize.number > 0;
        return {
          type: "genfrac",
          mode: parser.mode,
          numer,
          denom,
          continued: false,
          hasBarLine,
          barSize,
          leftDelim: null,
          rightDelim: null
        };
      }
    });
    htmlBuilder$3 = (grp, options) => {
      var style = options.style;
      var supSubGroup;
      var group;
      if (grp.type === "supsub") {
        supSubGroup = grp.sup ? buildGroup$1(grp.sup, options.havingStyle(style.sup()), options) : buildGroup$1(grp.sub, options.havingStyle(style.sub()), options);
        group = assertNodeType(grp.base, "horizBrace");
      } else {
        group = assertNodeType(grp, "horizBrace");
      }
      var body = buildGroup$1(group.base, options.havingBaseStyle(Style$1.DISPLAY));
      var braceBody = stretchySvg(group, options);
      var vlist;
      if (group.isOver) {
        vlist = makeVList({
          positionType: "firstBaseline",
          children: [{
            type: "elem",
            elem: body
          }, {
            type: "kern",
            size: 0.1
          }, {
            type: "elem",
            elem: braceBody,
            wrapperClasses: ["svg-align"]
          }]
        });
      } else {
        vlist = makeVList({
          positionType: "bottom",
          positionData: body.depth + 0.1 + braceBody.height,
          children: [{
            type: "elem",
            elem: braceBody,
            wrapperClasses: ["svg-align"]
          }, {
            type: "kern",
            size: 0.1
          }, {
            type: "elem",
            elem: body
          }]
        });
      }
      if (supSubGroup) {
        var vSpan = makeSpan(["minner", group.isOver ? "mover" : "munder"], [vlist], options);
        if (group.isOver) {
          vlist = makeVList({
            positionType: "firstBaseline",
            children: [{
              type: "elem",
              elem: vSpan
            }, {
              type: "kern",
              size: 0.2
            }, {
              type: "elem",
              elem: supSubGroup
            }]
          });
        } else {
          vlist = makeVList({
            positionType: "bottom",
            positionData: vSpan.depth + 0.2 + supSubGroup.height + supSubGroup.depth,
            children: [{
              type: "elem",
              elem: supSubGroup
            }, {
              type: "kern",
              size: 0.2
            }, {
              type: "elem",
              elem: vSpan
            }]
          });
        }
      }
      return makeSpan(["minner", group.isOver ? "mover" : "munder"], [vlist], options);
    };
    mathmlBuilder$2 = (group, options) => {
      var accentNode = stretchyMathML(group.label);
      return new MathNode(group.isOver ? "mover" : "munder", [buildGroup2(group.base, options), accentNode]);
    };
    defineFunction({
      type: "horizBrace",
      names: ["\\overbrace", "\\underbrace", "\\overbracket", "\\underbracket"],
      props: {
        numArgs: 1
      },
      handler(_ref, args) {
        var {
          parser,
          funcName
        } = _ref;
        return {
          type: "horizBrace",
          mode: parser.mode,
          label: funcName,
          isOver: funcName.includes("\\over"),
          base: args[0]
        };
      },
      htmlBuilder: htmlBuilder$3,
      mathmlBuilder: mathmlBuilder$2
    });
    defineFunction({
      type: "href",
      names: ["\\href"],
      props: {
        numArgs: 2,
        argTypes: ["url", "original"],
        allowedInText: true
      },
      handler: (_ref, args) => {
        var {
          parser
        } = _ref;
        var body = args[1];
        var href = assertNodeType(args[0], "url").url;
        if (!parser.settings.isTrusted({
          command: "\\href",
          url: href
        })) {
          return parser.formatUnsupportedCmd("\\href");
        }
        return {
          type: "href",
          mode: parser.mode,
          href,
          body: ordargument(body)
        };
      },
      htmlBuilder: (group, options) => {
        var elements = buildExpression$1(group.body, options, false);
        return makeAnchor(group.href, [], elements, options);
      },
      mathmlBuilder: (group, options) => {
        var math2 = buildExpressionRow(group.body, options);
        if (!(math2 instanceof MathNode)) {
          math2 = new MathNode("mrow", [math2]);
        }
        math2.setAttribute("href", group.href);
        return math2;
      }
    });
    defineFunction({
      type: "href",
      names: ["\\url"],
      props: {
        numArgs: 1,
        argTypes: ["url"],
        allowedInText: true
      },
      handler: (_ref2, args) => {
        var {
          parser
        } = _ref2;
        var href = assertNodeType(args[0], "url").url;
        if (!parser.settings.isTrusted({
          command: "\\url",
          url: href
        })) {
          return parser.formatUnsupportedCmd("\\url");
        }
        var chars = [];
        for (var i2 = 0; i2 < href.length; i2++) {
          var c = href[i2];
          if (c === "~") {
            c = "\\textasciitilde";
          }
          chars.push({
            type: "textord",
            mode: "text",
            text: c
          });
        }
        var body = {
          type: "text",
          mode: parser.mode,
          font: "\\texttt",
          body: chars
        };
        return {
          type: "href",
          mode: parser.mode,
          href,
          body: ordargument(body)
        };
      }
    });
    defineFunction({
      type: "hbox",
      names: ["\\hbox"],
      props: {
        numArgs: 1,
        argTypes: ["text"],
        allowedInText: true,
        primitive: true
      },
      handler(_ref, args) {
        var {
          parser
        } = _ref;
        return {
          type: "hbox",
          mode: parser.mode,
          body: ordargument(args[0])
        };
      },
      htmlBuilder(group, options) {
        var elements = buildExpression$1(group.body, options.withFont(""), false);
        return makeFragment(elements);
      },
      mathmlBuilder(group, options) {
        return new MathNode("mrow", buildExpression2(group.body, options.withFont("")));
      }
    });
    defineFunction({
      type: "html",
      names: ["\\htmlClass", "\\htmlId", "\\htmlStyle", "\\htmlData"],
      props: {
        numArgs: 2,
        argTypes: ["raw", "original"],
        allowedInText: true
      },
      handler: (_ref, args) => {
        var {
          parser,
          funcName,
          token
        } = _ref;
        var value = assertNodeType(args[0], "raw").string;
        var body = args[1];
        if (parser.settings.strict) {
          parser.settings.reportNonstrict("htmlExtension", "HTML extension is disabled on strict mode");
        }
        var trustContext;
        var attributes = {};
        switch (funcName) {
          case "\\htmlClass":
            attributes.class = value;
            trustContext = {
              command: "\\htmlClass",
              class: value
            };
            break;
          case "\\htmlId":
            attributes.id = value;
            trustContext = {
              command: "\\htmlId",
              id: value
            };
            break;
          case "\\htmlStyle":
            attributes.style = value;
            trustContext = {
              command: "\\htmlStyle",
              style: value
            };
            break;
          case "\\htmlData": {
            var data = value.split(",");
            for (var i2 = 0; i2 < data.length; i2++) {
              var item = data[i2];
              var firstEquals = item.indexOf("=");
              if (firstEquals < 0) {
                throw new ParseError("\\htmlData key/value '" + item + "' missing equals sign");
              }
              var key2 = item.slice(0, firstEquals);
              var _value = item.slice(firstEquals + 1);
              attributes["data-" + key2.trim()] = _value;
            }
            trustContext = {
              command: "\\htmlData",
              attributes
            };
            break;
          }
          default:
            throw new Error("Unrecognized html command");
        }
        if (!parser.settings.isTrusted(trustContext)) {
          return parser.formatUnsupportedCmd(funcName);
        }
        return {
          type: "html",
          mode: parser.mode,
          attributes,
          body: ordargument(body)
        };
      },
      htmlBuilder: (group, options) => {
        var elements = buildExpression$1(group.body, options, false);
        var classes = ["enclosing"];
        if (group.attributes.class) {
          classes.push(...group.attributes.class.trim().split(/\s+/));
        }
        var span = makeSpan(classes, elements, options);
        for (var attr in group.attributes) {
          if (attr !== "class" && group.attributes.hasOwnProperty(attr)) {
            span.setAttribute(attr, group.attributes[attr]);
          }
        }
        return span;
      },
      mathmlBuilder: (group, options) => {
        return buildExpressionRow(group.body, options);
      }
    });
    defineFunction({
      type: "htmlmathml",
      names: ["\\html@mathml"],
      props: {
        numArgs: 2,
        allowedInArgument: true,
        allowedInText: true
      },
      handler: (_ref, args) => {
        var {
          parser
        } = _ref;
        return {
          type: "htmlmathml",
          mode: parser.mode,
          html: ordargument(args[0]),
          mathml: ordargument(args[1])
        };
      },
      htmlBuilder: (group, options) => {
        var elements = buildExpression$1(group.html, options, false);
        return makeFragment(elements);
      },
      mathmlBuilder: (group, options) => {
        return buildExpressionRow(group.mathml, options);
      }
    });
    sizeData = function sizeData2(str) {
      if (/^[-+]? *(\d+(\.\d*)?|\.\d+)$/.test(str)) {
        return {
          number: +str,
          unit: "bp"
        };
      } else {
        var match = /([-+]?) *(\d+(?:\.\d*)?|\.\d+) *([a-z]{2})/.exec(str);
        if (!match) {
          throw new ParseError("Invalid size: '" + str + "' in \\includegraphics");
        }
        var data = {
          number: +(match[1] + match[2]),
          // sign + magnitude, cast to number
          unit: match[3]
        };
        if (!validUnit(data)) {
          throw new ParseError("Invalid unit: '" + data.unit + "' in \\includegraphics.");
        }
        return data;
      }
    };
    defineFunction({
      type: "includegraphics",
      names: ["\\includegraphics"],
      props: {
        numArgs: 1,
        numOptionalArgs: 1,
        argTypes: ["raw", "url"],
        allowedInText: false
      },
      handler: (_ref, args, optArgs) => {
        var {
          parser
        } = _ref;
        var width = {
          number: 0,
          unit: "em"
        };
        var height = {
          number: 0.9,
          unit: "em"
        };
        var totalheight = {
          number: 0,
          unit: "em"
        };
        var alt = "";
        if (optArgs[0]) {
          var attributeStr = assertNodeType(optArgs[0], "raw").string;
          var attributes = attributeStr.split(",");
          for (var i2 = 0; i2 < attributes.length; i2++) {
            var keyVal = attributes[i2].split("=");
            if (keyVal.length === 2) {
              var str = keyVal[1].trim();
              switch (keyVal[0].trim()) {
                case "alt":
                  alt = str;
                  break;
                case "width":
                  width = sizeData(str);
                  break;
                case "height":
                  height = sizeData(str);
                  break;
                case "totalheight":
                  totalheight = sizeData(str);
                  break;
                default:
                  throw new ParseError("Invalid key: '" + keyVal[0] + "' in \\includegraphics.");
              }
            }
          }
        }
        var src = assertNodeType(args[0], "url").url;
        if (alt === "") {
          alt = src;
          alt = alt.replace(/^.*[\\/]/, "");
          alt = alt.substring(0, alt.lastIndexOf("."));
        }
        if (!parser.settings.isTrusted({
          command: "\\includegraphics",
          url: src
        })) {
          return parser.formatUnsupportedCmd("\\includegraphics");
        }
        return {
          type: "includegraphics",
          mode: parser.mode,
          alt,
          width,
          height,
          totalheight,
          src
        };
      },
      htmlBuilder: (group, options) => {
        var height = calculateSize(group.height, options);
        var depth = 0;
        if (group.totalheight.number > 0) {
          depth = calculateSize(group.totalheight, options) - height;
        }
        var width = 0;
        if (group.width.number > 0) {
          width = calculateSize(group.width, options);
        }
        var style = {
          height: makeEm(height + depth)
        };
        if (width > 0) {
          style.width = makeEm(width);
        }
        if (depth > 0) {
          style.verticalAlign = makeEm(-depth);
        }
        var node2 = new Img(group.src, group.alt, style);
        node2.height = height;
        node2.depth = depth;
        return node2;
      },
      mathmlBuilder: (group, options) => {
        var node2 = new MathNode("mglyph", []);
        node2.setAttribute("alt", group.alt);
        var height = calculateSize(group.height, options);
        var depth = 0;
        if (group.totalheight.number > 0) {
          depth = calculateSize(group.totalheight, options) - height;
          node2.setAttribute("valign", makeEm(-depth));
        }
        node2.setAttribute("height", makeEm(height + depth));
        if (group.width.number > 0) {
          var width = calculateSize(group.width, options);
          node2.setAttribute("width", makeEm(width));
        }
        node2.setAttribute("src", group.src);
        return node2;
      }
    });
    defineFunction({
      type: "kern",
      names: ["\\kern", "\\mkern", "\\hskip", "\\mskip"],
      props: {
        numArgs: 1,
        argTypes: ["size"],
        primitive: true,
        allowedInText: true
      },
      handler(_ref, args) {
        var {
          parser,
          funcName
        } = _ref;
        var size = assertNodeType(args[0], "size");
        if (parser.settings.strict) {
          var mathFunction = funcName[1] === "m";
          var muUnit = size.value.unit === "mu";
          if (mathFunction) {
            if (!muUnit) {
              parser.settings.reportNonstrict("mathVsTextUnits", "LaTeX's " + funcName + " supports only mu units, " + ("not " + size.value.unit + " units"));
            }
            if (parser.mode !== "math") {
              parser.settings.reportNonstrict("mathVsTextUnits", "LaTeX's " + funcName + " works only in math mode");
            }
          } else {
            if (muUnit) {
              parser.settings.reportNonstrict("mathVsTextUnits", "LaTeX's " + funcName + " doesn't support mu units");
            }
          }
        }
        return {
          type: "kern",
          mode: parser.mode,
          dimension: size.value
        };
      },
      htmlBuilder(group, options) {
        return makeGlue(group.dimension, options);
      },
      mathmlBuilder(group, options) {
        var dimension = calculateSize(group.dimension, options);
        return new SpaceNode(dimension);
      }
    });
    defineFunction({
      type: "lap",
      names: ["\\mathllap", "\\mathrlap", "\\mathclap"],
      props: {
        numArgs: 1,
        allowedInText: true
      },
      handler: (_ref, args) => {
        var {
          parser,
          funcName
        } = _ref;
        var body = args[0];
        return {
          type: "lap",
          mode: parser.mode,
          alignment: funcName.slice(5),
          body
        };
      },
      htmlBuilder: (group, options) => {
        var inner2;
        if (group.alignment === "clap") {
          inner2 = makeSpan([], [buildGroup$1(group.body, options)]);
          inner2 = makeSpan(["inner"], [inner2], options);
        } else {
          inner2 = makeSpan(["inner"], [buildGroup$1(group.body, options)]);
        }
        var fix = makeSpan(["fix"], []);
        var node2 = makeSpan([group.alignment], [inner2, fix], options);
        var strut = makeSpan(["strut"]);
        strut.style.height = makeEm(node2.height + node2.depth);
        if (node2.depth) {
          strut.style.verticalAlign = makeEm(-node2.depth);
        }
        node2.children.unshift(strut);
        node2 = makeSpan(["thinbox"], [node2], options);
        return makeSpan(["mord", "vbox"], [node2], options);
      },
      mathmlBuilder: (group, options) => {
        var node2 = new MathNode("mpadded", [buildGroup2(group.body, options)]);
        if (group.alignment !== "rlap") {
          var offset = group.alignment === "llap" ? "-1" : "-0.5";
          node2.setAttribute("lspace", offset + "width");
        }
        node2.setAttribute("width", "0px");
        return node2;
      }
    });
    defineFunction({
      type: "styling",
      names: ["\\(", "$"],
      props: {
        numArgs: 0,
        allowedInText: true,
        allowedInMath: false
      },
      handler(_ref, args) {
        var {
          funcName,
          parser
        } = _ref;
        var outerMode = parser.mode;
        parser.switchMode("math");
        var close3 = funcName === "\\(" ? "\\)" : "$";
        var body = parser.parseExpression(false, close3);
        parser.expect(close3);
        parser.switchMode(outerMode);
        return {
          type: "styling",
          mode: parser.mode,
          style: "text",
          resetFont: true,
          body
        };
      }
    });
    defineFunction({
      type: "text",
      // Doesn't matter what this is.
      names: ["\\)", "\\]"],
      props: {
        numArgs: 0,
        allowedInText: true,
        allowedInMath: false
      },
      handler(context, args) {
        throw new ParseError("Mismatched " + context.funcName);
      }
    });
    chooseMathStyle = (group, options) => {
      switch (options.style.size) {
        case Style$1.DISPLAY.size:
          return group.display;
        case Style$1.TEXT.size:
          return group.text;
        case Style$1.SCRIPT.size:
          return group.script;
        case Style$1.SCRIPTSCRIPT.size:
          return group.scriptscript;
        default:
          return group.text;
      }
    };
    defineFunction({
      type: "mathchoice",
      names: ["\\mathchoice"],
      props: {
        numArgs: 4,
        primitive: true
      },
      handler: (_ref, args) => {
        var {
          parser
        } = _ref;
        return {
          type: "mathchoice",
          mode: parser.mode,
          display: ordargument(args[0]),
          text: ordargument(args[1]),
          script: ordargument(args[2]),
          scriptscript: ordargument(args[3])
        };
      },
      htmlBuilder: (group, options) => {
        var body = chooseMathStyle(group, options);
        var elements = buildExpression$1(body, options, false);
        return makeFragment(elements);
      },
      mathmlBuilder: (group, options) => {
        var body = chooseMathStyle(group, options);
        return buildExpressionRow(body, options);
      }
    });
    assembleSupSub = (base, supGroup, subGroup, options, style, slant, baseShift) => {
      base = makeSpan([], [base]);
      var subIsSingleCharacter = subGroup && isCharacterBox(subGroup);
      var sub2;
      var sup2;
      if (supGroup) {
        var elem = buildGroup$1(supGroup, options.havingStyle(style.sup()), options);
        sup2 = {
          elem,
          kern: Math.max(options.fontMetrics().bigOpSpacing1, options.fontMetrics().bigOpSpacing3 - elem.depth)
        };
      }
      if (subGroup) {
        var _elem = buildGroup$1(subGroup, options.havingStyle(style.sub()), options);
        sub2 = {
          elem: _elem,
          kern: Math.max(options.fontMetrics().bigOpSpacing2, options.fontMetrics().bigOpSpacing4 - _elem.height)
        };
      }
      var finalGroup;
      if (sup2 && sub2) {
        var bottom = options.fontMetrics().bigOpSpacing5 + sub2.elem.height + sub2.elem.depth + sub2.kern + base.depth + baseShift;
        finalGroup = makeVList({
          positionType: "bottom",
          positionData: bottom,
          children: [{
            type: "kern",
            size: options.fontMetrics().bigOpSpacing5
          }, {
            type: "elem",
            elem: sub2.elem,
            marginLeft: makeEm(-slant)
          }, {
            type: "kern",
            size: sub2.kern
          }, {
            type: "elem",
            elem: base
          }, {
            type: "kern",
            size: sup2.kern
          }, {
            type: "elem",
            elem: sup2.elem,
            marginLeft: makeEm(slant)
          }, {
            type: "kern",
            size: options.fontMetrics().bigOpSpacing5
          }]
        });
      } else if (sub2) {
        var top = base.height - baseShift;
        finalGroup = makeVList({
          positionType: "top",
          positionData: top,
          children: [{
            type: "kern",
            size: options.fontMetrics().bigOpSpacing5
          }, {
            type: "elem",
            elem: sub2.elem,
            marginLeft: makeEm(-slant)
          }, {
            type: "kern",
            size: sub2.kern
          }, {
            type: "elem",
            elem: base
          }]
        });
      } else if (sup2) {
        var _bottom = base.depth + baseShift;
        finalGroup = makeVList({
          positionType: "bottom",
          positionData: _bottom,
          children: [{
            type: "elem",
            elem: base
          }, {
            type: "kern",
            size: sup2.kern
          }, {
            type: "elem",
            elem: sup2.elem,
            marginLeft: makeEm(slant)
          }, {
            type: "kern",
            size: options.fontMetrics().bigOpSpacing5
          }]
        });
      } else {
        return base;
      }
      var parts = [finalGroup];
      if (sub2 && slant !== 0 && !subIsSingleCharacter) {
        var spacer = makeSpan(["mspace"], [], options);
        spacer.style.marginRight = makeEm(slant);
        parts.unshift(spacer);
      }
      return makeSpan(["mop", "op-limits"], parts, options);
    };
    noSuccessor = /* @__PURE__ */ new Set(["\\smallint"]);
    htmlBuilder$2 = (grp, options) => {
      var supGroup;
      var subGroup;
      var hasLimits = false;
      var group;
      if (grp.type === "supsub") {
        supGroup = grp.sup;
        subGroup = grp.sub;
        group = assertNodeType(grp.base, "op");
        hasLimits = true;
      } else {
        group = assertNodeType(grp, "op");
      }
      var style = options.style;
      var large = false;
      if (style.size === Style$1.DISPLAY.size && group.symbol && !noSuccessor.has(group.name)) {
        large = true;
      }
      var base;
      var symbolItalic;
      if (group.symbol) {
        var fontName = large ? "Size2-Regular" : "Size1-Regular";
        var stash = "";
        if (group.name === "\\oiint" || group.name === "\\oiiint") {
          stash = group.name.slice(1);
          group.name = stash === "oiint" ? "\\iint" : "\\iiint";
        }
        base = makeSymbol(group.name, fontName, "math", options, ["mop", "op-symbol", large ? "large-op" : "small-op"]);
        symbolItalic = base.italic;
        if (stash.length > 0) {
          var oval = staticSvg(stash + "Size" + (large ? "2" : "1"), options);
          base = makeVList({
            positionType: "individualShift",
            children: [{
              type: "elem",
              elem: base,
              shift: 0
            }, {
              type: "elem",
              elem: oval,
              shift: large ? 0.08 : 0
            }]
          });
          group.name = "\\" + stash;
          base.classes.unshift("mop");
          base.italic = symbolItalic;
        }
      } else if (group.body) {
        var inner2 = buildExpression$1(group.body, options, true);
        if (inner2.length === 1 && inner2[0] instanceof SymbolNode) {
          base = inner2[0];
          base.classes[0] = "mop";
        } else {
          base = makeSpan(["mop"], inner2, options);
        }
      } else {
        var output = [];
        for (var i2 = 1; i2 < group.name.length; i2++) {
          output.push(mathsym(group.name[i2], group.mode, options));
        }
        base = makeSpan(["mop"], output, options);
      }
      var baseShift = 0;
      var slant = 0;
      if ((base instanceof SymbolNode || group.name === "\\oiint" || group.name === "\\oiiint") && !group.suppressBaseShift) {
        var _base$italic;
        baseShift = (base.height - base.depth) / 2 - options.fontMetrics().axisHeight;
        slant = (_base$italic = base.italic) != null ? _base$italic : 0;
      }
      if (hasLimits) {
        return assembleSupSub(base, supGroup, subGroup, options, style, slant, baseShift);
      } else {
        if (baseShift) {
          base.style.position = "relative";
          base.style.top = makeEm(baseShift);
        }
        return base;
      }
    };
    mathmlBuilder$1 = (group, options) => {
      var node2;
      if (group.symbol) {
        node2 = new MathNode("mo", [makeText(group.name, group.mode)]);
        if (noSuccessor.has(group.name)) {
          node2.setAttribute("largeop", "false");
        }
      } else if (group.body) {
        node2 = new MathNode("mo", buildExpression2(group.body, options));
      } else {
        node2 = new MathNode("mi", [new TextNode(group.name.slice(1))]);
        var operator = new MathNode("mo", [makeText("\u2061", "text")]);
        if (group.parentIsSupSub) {
          node2 = new MathNode("mrow", [node2, operator]);
        } else {
          node2 = newDocumentFragment([node2, operator]);
        }
      }
      return node2;
    };
    singleCharBigOps = {
      "\u220F": "\\prod",
      "\u2210": "\\coprod",
      "\u2211": "\\sum",
      "\u22C0": "\\bigwedge",
      "\u22C1": "\\bigvee",
      "\u22C2": "\\bigcap",
      "\u22C3": "\\bigcup",
      "\u2A00": "\\bigodot",
      "\u2A01": "\\bigoplus",
      "\u2A02": "\\bigotimes",
      "\u2A04": "\\biguplus",
      "\u2A06": "\\bigsqcup"
    };
    defineFunction({
      type: "op",
      names: ["\\coprod", "\\bigvee", "\\bigwedge", "\\biguplus", "\\bigcap", "\\bigcup", "\\intop", "\\prod", "\\sum", "\\bigotimes", "\\bigoplus", "\\bigodot", "\\bigsqcup", "\\smallint", "\u220F", "\u2210", "\u2211", "\u22C0", "\u22C1", "\u22C2", "\u22C3", "\u2A00", "\u2A01", "\u2A02", "\u2A04", "\u2A06"],
      props: {
        numArgs: 0
      },
      handler: (_ref, args) => {
        var {
          parser,
          funcName
        } = _ref;
        var fName = funcName;
        if (fName.length === 1) {
          fName = singleCharBigOps[fName];
        }
        return {
          type: "op",
          mode: parser.mode,
          limits: true,
          parentIsSupSub: false,
          symbol: true,
          name: fName
        };
      },
      htmlBuilder: htmlBuilder$2,
      mathmlBuilder: mathmlBuilder$1
    });
    defineFunction({
      type: "op",
      names: ["\\mathop"],
      props: {
        numArgs: 1,
        primitive: true
      },
      handler: (_ref2, args) => {
        var {
          parser
        } = _ref2;
        var body = args[0];
        return {
          type: "op",
          mode: parser.mode,
          limits: false,
          parentIsSupSub: false,
          symbol: false,
          body: ordargument(body)
        };
      },
      htmlBuilder: htmlBuilder$2,
      mathmlBuilder: mathmlBuilder$1
    });
    singleCharIntegrals = {
      "\u222B": "\\int",
      "\u222C": "\\iint",
      "\u222D": "\\iiint",
      "\u222E": "\\oint",
      "\u222F": "\\oiint",
      "\u2230": "\\oiiint"
    };
    defineFunction({
      type: "op",
      names: ["\\arcsin", "\\arccos", "\\arctan", "\\arctg", "\\arcctg", "\\arg", "\\ch", "\\cos", "\\cosec", "\\cosh", "\\cot", "\\cotg", "\\coth", "\\csc", "\\ctg", "\\cth", "\\deg", "\\dim", "\\exp", "\\hom", "\\ker", "\\lg", "\\ln", "\\log", "\\sec", "\\sin", "\\sinh", "\\sh", "\\tan", "\\tanh", "\\tg", "\\th"],
      props: {
        numArgs: 0
      },
      handler(_ref3) {
        var {
          parser,
          funcName
        } = _ref3;
        return {
          type: "op",
          mode: parser.mode,
          limits: false,
          parentIsSupSub: false,
          symbol: false,
          name: funcName
        };
      },
      htmlBuilder: htmlBuilder$2,
      mathmlBuilder: mathmlBuilder$1
    });
    defineFunction({
      type: "op",
      names: ["\\det", "\\gcd", "\\inf", "\\lim", "\\max", "\\min", "\\Pr", "\\sup"],
      props: {
        numArgs: 0
      },
      handler(_ref4) {
        var {
          parser,
          funcName
        } = _ref4;
        return {
          type: "op",
          mode: parser.mode,
          limits: true,
          parentIsSupSub: false,
          symbol: false,
          name: funcName
        };
      },
      htmlBuilder: htmlBuilder$2,
      mathmlBuilder: mathmlBuilder$1
    });
    defineFunction({
      type: "op",
      names: ["\\int", "\\iint", "\\iiint", "\\oint", "\\oiint", "\\oiiint", "\u222B", "\u222C", "\u222D", "\u222E", "\u222F", "\u2230"],
      props: {
        numArgs: 0,
        allowedInArgument: true
      },
      handler(_ref5) {
        var {
          parser,
          funcName
        } = _ref5;
        var fName = funcName;
        if (fName.length === 1) {
          fName = singleCharIntegrals[fName];
        }
        return {
          type: "op",
          mode: parser.mode,
          limits: false,
          parentIsSupSub: false,
          symbol: true,
          name: fName
        };
      },
      htmlBuilder: htmlBuilder$2,
      mathmlBuilder: mathmlBuilder$1
    });
    htmlBuilder$1 = (grp, options) => {
      var supGroup;
      var subGroup;
      var hasLimits = false;
      var group;
      if (grp.type === "supsub") {
        supGroup = grp.sup;
        subGroup = grp.sub;
        group = assertNodeType(grp.base, "operatorname");
        hasLimits = true;
      } else {
        group = assertNodeType(grp, "operatorname");
      }
      var base;
      if (group.body.length > 0) {
        var body = group.body.map((child2) => {
          var childText = "text" in child2 ? child2.text : void 0;
          if (typeof childText === "string") {
            return {
              type: "textord",
              mode: child2.mode,
              text: childText
            };
          } else {
            return child2;
          }
        });
        var expression = buildExpression$1(body, options.withFont("mathrm"), true);
        for (var i2 = 0; i2 < expression.length; i2++) {
          var child = expression[i2];
          if (child instanceof SymbolNode) {
            child.text = child.text.replace(/\u2212/, "-").replace(/\u2217/, "*");
          }
        }
        base = makeSpan(["mop"], expression, options);
      } else {
        base = makeSpan(["mop"], [], options);
      }
      if (hasLimits) {
        return assembleSupSub(base, supGroup, subGroup, options, options.style, 0, 0);
      } else {
        return base;
      }
    };
    mathmlBuilder2 = (group, options) => {
      var expression = buildExpression2(group.body, options.withFont("mathrm"));
      var isAllString = true;
      for (var i2 = 0; i2 < expression.length; i2++) {
        var node2 = expression[i2];
        if (node2 instanceof SpaceNode) ;
        else if (node2 instanceof MathNode) {
          switch (node2.type) {
            case "mi":
            case "mn":
            case "mspace":
            case "mtext":
              break;
            // Do nothing yet.
            case "mo": {
              var child = node2.children[0];
              if (node2.children.length === 1 && child instanceof TextNode) {
                child.text = child.text.replace(/\u2212/, "-").replace(/\u2217/, "*");
              } else {
                isAllString = false;
              }
              break;
            }
            default:
              isAllString = false;
          }
        } else {
          isAllString = false;
        }
      }
      if (isAllString) {
        var word = expression.map((node3) => node3.toText()).join("");
        expression = [new TextNode(word)];
      }
      var identifier2 = new MathNode("mi", expression);
      identifier2.setAttribute("mathvariant", "normal");
      var operator = new MathNode("mo", [makeText("\u2061", "text")]);
      if (group.parentIsSupSub) {
        return new MathNode("mrow", [identifier2, operator]);
      } else {
        return newDocumentFragment([identifier2, operator]);
      }
    };
    defineFunction({
      type: "operatorname",
      names: ["\\operatorname@", "\\operatornamewithlimits"],
      props: {
        numArgs: 1
      },
      handler: (_ref, args) => {
        var {
          parser,
          funcName
        } = _ref;
        var body = args[0];
        return {
          type: "operatorname",
          mode: parser.mode,
          body: ordargument(body),
          alwaysHandleSupSub: funcName === "\\operatornamewithlimits",
          limits: false,
          parentIsSupSub: false
        };
      },
      htmlBuilder: htmlBuilder$1,
      mathmlBuilder: mathmlBuilder2
    });
    defineMacro("\\operatorname", "\\@ifstar\\operatornamewithlimits\\operatorname@");
    defineFunctionBuilders({
      type: "ordgroup",
      htmlBuilder(group, options) {
        if (group.semisimple) {
          return makeFragment(buildExpression$1(group.body, options, false));
        }
        return makeSpan(["mord"], buildExpression$1(group.body, options, true), options);
      },
      mathmlBuilder(group, options) {
        return buildExpressionRow(group.body, options, true);
      }
    });
    defineFunction({
      type: "overline",
      names: ["\\overline"],
      props: {
        numArgs: 1
      },
      handler(_ref, args) {
        var {
          parser
        } = _ref;
        var body = args[0];
        return {
          type: "overline",
          mode: parser.mode,
          body
        };
      },
      htmlBuilder(group, options) {
        var innerGroup = buildGroup$1(group.body, options.havingCrampedStyle());
        var line = makeLineSpan("overline-line", options);
        var defaultRuleThickness = options.fontMetrics().defaultRuleThickness;
        var vlist = makeVList({
          positionType: "firstBaseline",
          children: [{
            type: "elem",
            elem: innerGroup
          }, {
            type: "kern",
            size: 3 * defaultRuleThickness
          }, {
            type: "elem",
            elem: line
          }, {
            type: "kern",
            size: defaultRuleThickness
          }]
        });
        return makeSpan(["mord", "overline"], [vlist], options);
      },
      mathmlBuilder(group, options) {
        var operator = new MathNode("mo", [new TextNode("\u203E")]);
        operator.setAttribute("stretchy", "true");
        var node2 = new MathNode("mover", [buildGroup2(group.body, options), operator]);
        node2.setAttribute("accent", "true");
        return node2;
      }
    });
    defineFunction({
      type: "phantom",
      names: ["\\phantom"],
      props: {
        numArgs: 1,
        allowedInText: true
      },
      handler: (_ref, args) => {
        var {
          parser
        } = _ref;
        var body = args[0];
        return {
          type: "phantom",
          mode: parser.mode,
          body: ordargument(body)
        };
      },
      htmlBuilder: (group, options) => {
        var elements = buildExpression$1(group.body, options.withPhantom(), false);
        return makeFragment(elements);
      },
      mathmlBuilder: (group, options) => {
        var inner2 = buildExpression2(group.body, options);
        return new MathNode("mphantom", inner2);
      }
    });
    defineMacro("\\hphantom", "\\smash{\\phantom{#1}}");
    defineFunction({
      type: "vphantom",
      names: ["\\vphantom"],
      props: {
        numArgs: 1,
        allowedInText: true
      },
      handler: (_ref2, args) => {
        var {
          parser
        } = _ref2;
        var body = args[0];
        return {
          type: "vphantom",
          mode: parser.mode,
          body
        };
      },
      htmlBuilder: (group, options) => {
        var inner2 = makeSpan(["inner"], [buildGroup$1(group.body, options.withPhantom())]);
        var fix = makeSpan(["fix"], []);
        return makeSpan(["mord", "rlap"], [inner2, fix], options);
      },
      mathmlBuilder: (group, options) => {
        var inner2 = buildExpression2(ordargument(group.body), options);
        var phantom = new MathNode("mphantom", inner2);
        var node2 = new MathNode("mpadded", [phantom]);
        node2.setAttribute("width", "0px");
        return node2;
      }
    });
    defineFunction({
      type: "raisebox",
      names: ["\\raisebox"],
      props: {
        numArgs: 2,
        argTypes: ["size", "hbox"],
        allowedInText: true
      },
      handler(_ref, args) {
        var {
          parser
        } = _ref;
        var amount = assertNodeType(args[0], "size").value;
        var body = args[1];
        return {
          type: "raisebox",
          mode: parser.mode,
          dy: amount,
          body
        };
      },
      htmlBuilder(group, options) {
        var body = buildGroup$1(group.body, options);
        var dy = calculateSize(group.dy, options);
        return makeVList({
          positionType: "shift",
          positionData: -dy,
          children: [{
            type: "elem",
            elem: body
          }]
        });
      },
      mathmlBuilder(group, options) {
        var node2 = new MathNode("mpadded", [buildGroup2(group.body, options)]);
        var dy = group.dy.number + group.dy.unit;
        node2.setAttribute("voffset", dy);
        return node2;
      }
    });
    defineFunction({
      type: "internal",
      names: ["\\relax"],
      props: {
        numArgs: 0,
        allowedInText: true,
        allowedInArgument: true
      },
      handler(_ref) {
        var {
          parser
        } = _ref;
        return {
          type: "internal",
          mode: parser.mode
        };
      }
    });
    defineFunction({
      type: "rule",
      names: ["\\rule"],
      props: {
        numArgs: 2,
        numOptionalArgs: 1,
        allowedInText: true,
        allowedInMath: true,
        argTypes: ["size", "size", "size"]
      },
      handler(_ref, args, optArgs) {
        var {
          parser
        } = _ref;
        var shift = optArgs[0];
        var width = assertNodeType(args[0], "size");
        var height = assertNodeType(args[1], "size");
        return {
          type: "rule",
          mode: parser.mode,
          shift: shift && assertNodeType(shift, "size").value,
          width: width.value,
          height: height.value
        };
      },
      htmlBuilder(group, options) {
        var rule = makeSpan(["mord", "rule"], [], options);
        var width = calculateSize(group.width, options);
        var height = calculateSize(group.height, options);
        var shift = group.shift ? calculateSize(group.shift, options) : 0;
        rule.style.borderRightWidth = makeEm(width);
        rule.style.borderTopWidth = makeEm(height);
        rule.style.bottom = makeEm(shift);
        rule.width = width;
        rule.height = height + shift;
        rule.depth = -shift;
        rule.maxFontSize = height * 1.125 * options.sizeMultiplier;
        return rule;
      },
      mathmlBuilder(group, options) {
        var width = calculateSize(group.width, options);
        var height = calculateSize(group.height, options);
        var shift = group.shift ? calculateSize(group.shift, options) : 0;
        var color = options.color && options.getColor() || "black";
        var rule = new MathNode("mspace");
        rule.setAttribute("mathbackground", color);
        rule.setAttribute("width", makeEm(width));
        rule.setAttribute("height", makeEm(height));
        var wrapper = new MathNode("mpadded", [rule]);
        if (shift >= 0) {
          wrapper.setAttribute("height", makeEm(shift));
        } else {
          wrapper.setAttribute("height", makeEm(shift));
          wrapper.setAttribute("depth", makeEm(-shift));
        }
        wrapper.setAttribute("voffset", makeEm(shift));
        return wrapper;
      }
    });
    sizeFuncs = ["\\tiny", "\\sixptsize", "\\scriptsize", "\\footnotesize", "\\small", "\\normalsize", "\\large", "\\Large", "\\LARGE", "\\huge", "\\Huge"];
    htmlBuilder2 = (group, options) => {
      var newOptions = options.havingSize(group.size);
      return sizingGroup(group.body, newOptions, options);
    };
    defineFunction({
      type: "sizing",
      names: sizeFuncs,
      props: {
        numArgs: 0,
        allowedInText: true
      },
      handler: (_ref, args) => {
        var {
          breakOnTokenText,
          funcName,
          parser
        } = _ref;
        var body = parser.parseExpression(false, breakOnTokenText);
        return {
          type: "sizing",
          mode: parser.mode,
          // Figure out what size to use based on the list of functions above
          size: sizeFuncs.indexOf(funcName) + 1,
          body
        };
      },
      htmlBuilder: htmlBuilder2,
      mathmlBuilder: (group, options) => {
        var newOptions = options.havingSize(group.size);
        var inner2 = buildExpression2(group.body, newOptions);
        var node2 = new MathNode("mstyle", inner2);
        node2.setAttribute("mathsize", makeEm(newOptions.sizeMultiplier));
        return node2;
      }
    });
    defineFunction({
      type: "smash",
      names: ["\\smash"],
      props: {
        numArgs: 1,
        numOptionalArgs: 1,
        allowedInText: true
      },
      handler: (_ref, args, optArgs) => {
        var {
          parser
        } = _ref;
        var smashHeight = false;
        var smashDepth = false;
        var tbArg = optArgs[0] && assertNodeType(optArgs[0], "ordgroup");
        if (tbArg) {
          var letter;
          for (var i2 = 0; i2 < tbArg.body.length; ++i2) {
            var node2 = tbArg.body[i2];
            letter = assertSymbolNodeType(node2).text;
            if (letter === "t") {
              smashHeight = true;
            } else if (letter === "b") {
              smashDepth = true;
            } else {
              smashHeight = false;
              smashDepth = false;
              break;
            }
          }
        } else {
          smashHeight = true;
          smashDepth = true;
        }
        var body = args[0];
        return {
          type: "smash",
          mode: parser.mode,
          body,
          smashHeight,
          smashDepth
        };
      },
      htmlBuilder: (group, options) => {
        var node2 = makeSpan([], [buildGroup$1(group.body, options)]);
        if (!group.smashHeight && !group.smashDepth) {
          return node2;
        }
        if (group.smashHeight) {
          node2.height = 0;
        }
        if (group.smashDepth) {
          node2.depth = 0;
        }
        if (group.smashHeight && group.smashDepth) {
          return makeSpan(["mord", "smash"], [node2], options);
        }
        if (node2.children) {
          for (var i2 = 0; i2 < node2.children.length; i2++) {
            if (group.smashHeight) {
              node2.children[i2].height = 0;
            }
            if (group.smashDepth) {
              node2.children[i2].depth = 0;
            }
          }
        }
        var smashedNode = makeVList({
          positionType: "firstBaseline",
          children: [{
            type: "elem",
            elem: node2
          }]
        });
        return makeSpan(["mord"], [smashedNode], options);
      },
      mathmlBuilder: (group, options) => {
        var node2 = new MathNode("mpadded", [buildGroup2(group.body, options)]);
        if (group.smashHeight) {
          node2.setAttribute("height", "0px");
        }
        if (group.smashDepth) {
          node2.setAttribute("depth", "0px");
        }
        return node2;
      }
    });
    defineFunction({
      type: "sqrt",
      names: ["\\sqrt"],
      props: {
        numArgs: 1,
        numOptionalArgs: 1
      },
      handler(_ref, args, optArgs) {
        var {
          parser
        } = _ref;
        var index = optArgs[0];
        var body = args[0];
        return {
          type: "sqrt",
          mode: parser.mode,
          body,
          index
        };
      },
      htmlBuilder(group, options) {
        var inner2 = buildGroup$1(group.body, options.havingCrampedStyle());
        if (inner2.height === 0) {
          inner2.height = options.fontMetrics().xHeight;
        }
        inner2 = wrapFragment(inner2, options);
        var metrics = options.fontMetrics();
        var theta = metrics.defaultRuleThickness;
        var phi = theta;
        if (options.style.id < Style$1.TEXT.id) {
          phi = options.fontMetrics().xHeight;
        }
        var lineClearance = theta + phi / 4;
        var minDelimiterHeight = inner2.height + inner2.depth + lineClearance + theta;
        var {
          span: img,
          ruleWidth,
          advanceWidth
        } = makeSqrtImage(minDelimiterHeight, options);
        var delimDepth = img.height - ruleWidth;
        if (delimDepth > inner2.height + inner2.depth + lineClearance) {
          lineClearance = (lineClearance + delimDepth - inner2.height - inner2.depth) / 2;
        }
        var imgShift = img.height - inner2.height - lineClearance - ruleWidth;
        inner2.style.paddingLeft = makeEm(advanceWidth);
        var body = makeVList({
          positionType: "firstBaseline",
          children: [{
            type: "elem",
            elem: inner2,
            wrapperClasses: ["svg-align"]
          }, {
            type: "kern",
            size: -(inner2.height + imgShift)
          }, {
            type: "elem",
            elem: img
          }, {
            type: "kern",
            size: ruleWidth
          }]
        });
        if (!group.index) {
          return makeSpan(["mord", "sqrt"], [body], options);
        } else {
          var newOptions = options.havingStyle(Style$1.SCRIPTSCRIPT);
          var rootm = buildGroup$1(group.index, newOptions, options);
          var toShift = 0.6 * (body.height - body.depth);
          var rootVList = makeVList({
            positionType: "shift",
            positionData: -toShift,
            children: [{
              type: "elem",
              elem: rootm
            }]
          });
          var rootVListWrap = makeSpan(["root"], [rootVList]);
          return makeSpan(["mord", "sqrt"], [rootVListWrap, body], options);
        }
      },
      mathmlBuilder(group, options) {
        var {
          body,
          index
        } = group;
        return index ? new MathNode("mroot", [buildGroup2(body, options), buildGroup2(index, options)]) : new MathNode("msqrt", [buildGroup2(body, options)]);
      }
    });
    styleMap = {
      "display": Style$1.DISPLAY,
      "text": Style$1.TEXT,
      "script": Style$1.SCRIPT,
      "scriptscript": Style$1.SCRIPTSCRIPT
    };
    defineFunction({
      type: "styling",
      names: ["\\displaystyle", "\\textstyle", "\\scriptstyle", "\\scriptscriptstyle"],
      props: {
        numArgs: 0,
        allowedInText: true,
        primitive: true
      },
      handler(_ref, args) {
        var {
          breakOnTokenText,
          funcName,
          parser
        } = _ref;
        var body = parser.parseExpression(true, breakOnTokenText);
        var style = funcName.slice(1, funcName.length - 5);
        if (!isStyleStr(style)) {
          throw new Error("Unknown style: " + style);
        }
        return {
          type: "styling",
          mode: parser.mode,
          // Figure out what style to use by pulling out the style from
          // the function name
          style,
          body
        };
      },
      htmlBuilder(group, options) {
        var newStyle = styleMap[group.style];
        var newOptions = options.havingStyle(newStyle);
        if (group.resetFont) {
          newOptions = newOptions.withFont("");
        }
        return sizingGroup(group.body, newOptions, options);
      },
      mathmlBuilder(group, options) {
        var newStyle = styleMap[group.style];
        var newOptions = options.havingStyle(newStyle);
        if (group.resetFont) {
          newOptions = newOptions.withFont("");
        }
        var inner2 = buildExpression2(group.body, newOptions);
        var node2 = new MathNode("mstyle", inner2);
        var styleAttributes = {
          "display": ["0", "true"],
          "text": ["0", "false"],
          "script": ["1", "false"],
          "scriptscript": ["2", "false"]
        };
        var attr = styleAttributes[group.style];
        node2.setAttribute("scriptlevel", attr[0]);
        node2.setAttribute("displaystyle", attr[1]);
        return node2;
      }
    });
    htmlBuilderDelegate = function htmlBuilderDelegate2(group, options) {
      var base = group.base;
      if (!base) {
        return null;
      } else if (base.type === "op") {
        var delegate = base.limits && (options.style.size === Style$1.DISPLAY.size || base.alwaysHandleSupSub);
        return delegate ? htmlBuilder$2 : null;
      } else if (base.type === "operatorname") {
        var _delegate = base.alwaysHandleSupSub && (options.style.size === Style$1.DISPLAY.size || base.limits);
        return _delegate ? htmlBuilder$1 : null;
      } else if (base.type === "accent") {
        return isCharacterBox(base.base) ? htmlBuilder$a : null;
      } else if (base.type === "horizBrace") {
        var isSup = !group.sub;
        return isSup === base.isOver ? htmlBuilder$3 : null;
      } else {
        return null;
      }
    };
    defineFunctionBuilders({
      type: "supsub",
      htmlBuilder(group, options) {
        var builderDelegate = htmlBuilderDelegate(group, options);
        if (builderDelegate) {
          return builderDelegate(group, options);
        }
        var {
          base: valueBase,
          sup: valueSup,
          sub: valueSub
        } = group;
        var base = buildGroup$1(valueBase, options);
        var supm;
        var subm;
        var metrics = options.fontMetrics();
        var supShift = 0;
        var subShift = 0;
        var isCharBox = valueBase && isCharacterBox(valueBase);
        if (valueSup) {
          var newOptions = options.havingStyle(options.style.sup());
          supm = buildGroup$1(valueSup, newOptions, options);
          if (!isCharBox) {
            supShift = base.height - newOptions.fontMetrics().supDrop * newOptions.sizeMultiplier / options.sizeMultiplier;
          }
        }
        if (valueSub) {
          var _newOptions = options.havingStyle(options.style.sub());
          subm = buildGroup$1(valueSub, _newOptions, options);
          if (!isCharBox) {
            subShift = base.depth + _newOptions.fontMetrics().subDrop * _newOptions.sizeMultiplier / options.sizeMultiplier;
          }
        }
        var minSupShift;
        if (options.style === Style$1.DISPLAY) {
          minSupShift = metrics.sup1;
        } else if (options.style.cramped) {
          minSupShift = metrics.sup3;
        } else {
          minSupShift = metrics.sup2;
        }
        var multiplier = options.sizeMultiplier;
        var marginRight = makeEm(0.5 / metrics.ptPerEm / multiplier);
        var marginLeft = null;
        if (subm) {
          var isOiint = group.base && group.base.type === "op" && group.base.name && (group.base.name === "\\oiint" || group.base.name === "\\oiiint");
          if (base instanceof SymbolNode || isOiint) {
            var _base$italic;
            marginLeft = makeEm(-((_base$italic = base.italic) != null ? _base$italic : 0));
          }
        }
        var supsub;
        if (supm && subm) {
          supShift = Math.max(supShift, minSupShift, supm.depth + 0.25 * metrics.xHeight);
          subShift = Math.max(subShift, metrics.sub2);
          var ruleWidth = metrics.defaultRuleThickness;
          var maxWidth = 4 * ruleWidth;
          if (supShift - supm.depth - (subm.height - subShift) < maxWidth) {
            subShift = maxWidth - (supShift - supm.depth) + subm.height;
            var psi = 0.8 * metrics.xHeight - (supShift - supm.depth);
            if (psi > 0) {
              supShift += psi;
              subShift -= psi;
            }
          }
          var vlistElem = [{
            type: "elem",
            elem: subm,
            shift: subShift,
            marginRight,
            marginLeft
          }, {
            type: "elem",
            elem: supm,
            shift: -supShift,
            marginRight
          }];
          supsub = makeVList({
            positionType: "individualShift",
            children: vlistElem
          });
        } else if (subm) {
          subShift = Math.max(subShift, metrics.sub1, subm.height - 0.8 * metrics.xHeight);
          var _vlistElem = [{
            type: "elem",
            elem: subm,
            marginLeft,
            marginRight
          }];
          supsub = makeVList({
            positionType: "shift",
            positionData: subShift,
            children: _vlistElem
          });
        } else if (supm) {
          supShift = Math.max(supShift, minSupShift, supm.depth + 0.25 * metrics.xHeight);
          supsub = makeVList({
            positionType: "shift",
            positionData: -supShift,
            children: [{
              type: "elem",
              elem: supm,
              marginRight
            }]
          });
        } else {
          throw new Error("supsub must have either sup or sub.");
        }
        var mclass = getTypeOfDomTree(base, "right") || "mord";
        return makeSpan([mclass], [base, makeSpan(["msupsub"], [supsub])], options);
      },
      mathmlBuilder(group, options) {
        var isBrace = false;
        var isOver;
        var isSup;
        if (group.base && group.base.type === "horizBrace") {
          isSup = !!group.sup;
          if (isSup === group.base.isOver) {
            isBrace = true;
            isOver = group.base.isOver;
          }
        }
        if (group.base && (group.base.type === "op" || group.base.type === "operatorname")) {
          group.base.parentIsSupSub = true;
        }
        var children = [buildGroup2(group.base, options)];
        if (group.sub) {
          children.push(buildGroup2(group.sub, options));
        }
        if (group.sup) {
          children.push(buildGroup2(group.sup, options));
        }
        var nodeType;
        if (isBrace) {
          nodeType = isOver ? "mover" : "munder";
        } else if (!group.sub) {
          var base = group.base;
          if (base && base.type === "op" && base.limits && (options.style === Style$1.DISPLAY || base.alwaysHandleSupSub)) {
            nodeType = "mover";
          } else if (base && base.type === "operatorname" && base.alwaysHandleSupSub && (base.limits || options.style === Style$1.DISPLAY)) {
            nodeType = "mover";
          } else {
            nodeType = "msup";
          }
        } else if (!group.sup) {
          var _base = group.base;
          if (_base && _base.type === "op" && _base.limits && (options.style === Style$1.DISPLAY || _base.alwaysHandleSupSub)) {
            nodeType = "munder";
          } else if (_base && _base.type === "operatorname" && _base.alwaysHandleSupSub && (_base.limits || options.style === Style$1.DISPLAY)) {
            nodeType = "munder";
          } else {
            nodeType = "msub";
          }
        } else {
          var _base2 = group.base;
          if (_base2 && _base2.type === "op" && _base2.limits && options.style === Style$1.DISPLAY) {
            nodeType = "munderover";
          } else if (_base2 && _base2.type === "operatorname" && _base2.alwaysHandleSupSub && (options.style === Style$1.DISPLAY || _base2.limits)) {
            nodeType = "munderover";
          } else {
            nodeType = "msubsup";
          }
        }
        return new MathNode(nodeType, children);
      }
    });
    defineFunctionBuilders({
      type: "atom",
      htmlBuilder(group, options) {
        return mathsym(group.text, group.mode, options, ["m" + group.family]);
      },
      mathmlBuilder(group, options) {
        var node2 = new MathNode("mo", [makeText(group.text, group.mode)]);
        if (group.family === "bin") {
          var variant = getVariant(group, options);
          if (variant === "bold-italic") {
            node2.setAttribute("mathvariant", variant);
          }
        } else if (group.family === "punct") {
          node2.setAttribute("separator", "true");
        } else if (group.family === "open" || group.family === "close") {
          node2.setAttribute("stretchy", "false");
        }
        return node2;
      }
    });
    defaultVariant = {
      "mi": "italic",
      "mn": "normal",
      "mtext": "normal"
    };
    defineFunctionBuilders({
      type: "mathord",
      htmlBuilder(group, options) {
        return makeOrd(group, options, "mathord");
      },
      mathmlBuilder(group, options) {
        var node2 = new MathNode("mi", [makeText(group.text, group.mode, options)]);
        var variant = getVariant(group, options) || "italic";
        if (variant !== defaultVariant[node2.type]) {
          node2.setAttribute("mathvariant", variant);
        }
        return node2;
      }
    });
    defineFunctionBuilders({
      type: "textord",
      htmlBuilder(group, options) {
        return makeOrd(group, options, "textord");
      },
      mathmlBuilder(group, options) {
        var text2 = makeText(group.text, group.mode, options);
        var variant = getVariant(group, options) || "normal";
        var node2;
        if (group.mode === "text") {
          node2 = new MathNode("mtext", [text2]);
        } else if (/[0-9]/.test(group.text)) {
          node2 = new MathNode("mn", [text2]);
        } else if (group.text === "\\prime") {
          node2 = new MathNode("mo", [text2]);
        } else {
          node2 = new MathNode("mi", [text2]);
        }
        if (variant !== defaultVariant[node2.type]) {
          node2.setAttribute("mathvariant", variant);
        }
        return node2;
      }
    });
    cssSpace = {
      "\\nobreak": "nobreak",
      "\\allowbreak": "allowbreak"
    };
    regularSpace = {
      " ": {},
      "\\ ": {},
      "~": {
        className: "nobreak"
      },
      "\\space": {},
      "\\nobreakspace": {
        className: "nobreak"
      }
    };
    defineFunctionBuilders({
      type: "spacing",
      htmlBuilder(group, options) {
        if (regularSpace.hasOwnProperty(group.text)) {
          var className = regularSpace[group.text].className || "";
          if (group.mode === "text") {
            var ord = makeOrd(group, options, "textord");
            ord.classes.push(className);
            return ord;
          } else {
            return makeSpan(["mspace", className], [mathsym(group.text, group.mode, options)], options);
          }
        } else if (cssSpace.hasOwnProperty(group.text)) {
          return makeSpan(["mspace", cssSpace[group.text]], [], options);
        } else {
          throw new ParseError('Unknown type of space "' + group.text + '"');
        }
      },
      mathmlBuilder(group, options) {
        var node2;
        if (regularSpace.hasOwnProperty(group.text)) {
          node2 = new MathNode("mtext", [new TextNode("\xA0")]);
        } else if (cssSpace.hasOwnProperty(group.text)) {
          return new MathNode("mspace");
        } else {
          throw new ParseError('Unknown type of space "' + group.text + '"');
        }
        return node2;
      }
    });
    pad = () => {
      var padNode = new MathNode("mtd", []);
      padNode.setAttribute("width", "50%");
      return padNode;
    };
    defineFunctionBuilders({
      type: "tag",
      mathmlBuilder(group, options) {
        var table = new MathNode("mtable", [new MathNode("mtr", [pad(), new MathNode("mtd", [buildExpressionRow(group.body, options)]), pad(), new MathNode("mtd", [buildExpressionRow(group.tag, options)])])]);
        table.setAttribute("width", "100%");
        return table;
      }
    });
    textFontFamilies = {
      "\\text": void 0,
      "\\textrm": "textrm",
      "\\textsf": "textsf",
      "\\texttt": "texttt",
      "\\textnormal": "textrm"
    };
    textFontWeights = {
      "\\textbf": "textbf",
      "\\textmd": "textmd"
    };
    textFontShapes = {
      "\\textit": "textit",
      "\\textup": "textup"
    };
    optionsWithFont = (group, options) => {
      var font = group.font;
      if (!font) {
        return options;
      } else if (textFontFamilies[font]) {
        return options.withTextFontFamily(textFontFamilies[font]);
      } else if (textFontWeights[font]) {
        return options.withTextFontWeight(textFontWeights[font]);
      } else if (font === "\\emph") {
        return options.fontShape === "textit" ? options.withTextFontShape("textup") : options.withTextFontShape("textit");
      }
      return options.withTextFontShape(textFontShapes[font]);
    };
    defineFunction({
      type: "text",
      names: [
        // Font families
        "\\text",
        "\\textrm",
        "\\textsf",
        "\\texttt",
        "\\textnormal",
        // Font weights
        "\\textbf",
        "\\textmd",
        // Font Shapes
        "\\textit",
        "\\textup",
        "\\emph"
      ],
      props: {
        numArgs: 1,
        argTypes: ["text"],
        allowedInArgument: true,
        allowedInText: true
      },
      handler(_ref, args) {
        var {
          parser,
          funcName
        } = _ref;
        var body = args[0];
        return {
          type: "text",
          mode: parser.mode,
          body: ordargument(body),
          font: funcName
        };
      },
      htmlBuilder(group, options) {
        var newOptions = optionsWithFont(group, options);
        var inner2 = buildExpression$1(group.body, newOptions, true);
        return makeSpan(["mord", "text"], inner2, newOptions);
      },
      mathmlBuilder(group, options) {
        var newOptions = optionsWithFont(group, options);
        return buildExpressionRow(group.body, newOptions);
      }
    });
    defineFunction({
      type: "underline",
      names: ["\\underline"],
      props: {
        numArgs: 1,
        allowedInText: true
      },
      handler(_ref, args) {
        var {
          parser
        } = _ref;
        return {
          type: "underline",
          mode: parser.mode,
          body: args[0]
        };
      },
      htmlBuilder(group, options) {
        var innerGroup = buildGroup$1(group.body, options);
        var line = makeLineSpan("underline-line", options);
        var defaultRuleThickness = options.fontMetrics().defaultRuleThickness;
        var vlist = makeVList({
          positionType: "top",
          positionData: innerGroup.height,
          children: [{
            type: "kern",
            size: defaultRuleThickness
          }, {
            type: "elem",
            elem: line
          }, {
            type: "kern",
            size: 3 * defaultRuleThickness
          }, {
            type: "elem",
            elem: innerGroup
          }]
        });
        return makeSpan(["mord", "underline"], [vlist], options);
      },
      mathmlBuilder(group, options) {
        var operator = new MathNode("mo", [new TextNode("\u203E")]);
        operator.setAttribute("stretchy", "true");
        var node2 = new MathNode("munder", [buildGroup2(group.body, options), operator]);
        node2.setAttribute("accentunder", "true");
        return node2;
      }
    });
    defineFunction({
      type: "vcenter",
      names: ["\\vcenter"],
      props: {
        numArgs: 1,
        argTypes: ["original"],
        // In LaTeX, \vcenter can act only on a box.
        allowedInText: false
      },
      handler(_ref, args) {
        var {
          parser
        } = _ref;
        return {
          type: "vcenter",
          mode: parser.mode,
          body: args[0]
        };
      },
      htmlBuilder(group, options) {
        var body = buildGroup$1(group.body, options);
        var axisHeight = options.fontMetrics().axisHeight;
        var dy = 0.5 * (body.height - axisHeight - (body.depth + axisHeight));
        return makeVList({
          positionType: "shift",
          positionData: dy,
          children: [{
            type: "elem",
            elem: body
          }]
        });
      },
      mathmlBuilder(group, options) {
        var mpadded = new MathNode("mpadded", [buildGroup2(group.body, options)], ["vcenter"]);
        return new MathNode("mrow", [mpadded]);
      }
    });
    defineFunction({
      type: "verb",
      names: ["\\verb"],
      props: {
        numArgs: 0,
        allowedInText: true
      },
      handler(context, args, optArgs) {
        throw new ParseError("\\verb ended by end of line instead of matching delimiter");
      },
      htmlBuilder(group, options) {
        var text2 = makeVerb(group);
        var body = [];
        var newOptions = options.havingStyle(options.style.text());
        for (var i2 = 0; i2 < text2.length; i2++) {
          var c = text2[i2];
          if (c === "~") {
            c = "\\textasciitilde";
          }
          body.push(makeSymbol(c, "Typewriter-Regular", group.mode, newOptions, ["mord", "texttt"]));
        }
        return makeSpan(["mord", "text"].concat(newOptions.sizingClasses(options)), tryCombineChars(body), newOptions);
      },
      mathmlBuilder(group, options) {
        var text2 = new TextNode(makeVerb(group));
        var node2 = new MathNode("mtext", [text2]);
        node2.setAttribute("mathvariant", "monospace");
        return node2;
      }
    });
    makeVerb = (group) => group.body.replace(/ /g, group.star ? "\u2423" : "\xA0");
    functions = _functions;
    spaceRegexString = "[ \r\n	]";
    controlWordRegexString = "\\\\[a-zA-Z@]+";
    controlSymbolRegexString = "\\\\[^\uD800-\uDFFF]";
    controlWordWhitespaceRegexString = "(" + controlWordRegexString + ")" + spaceRegexString + "*";
    controlSpaceRegexString = "\\\\(\n|[ \r	]+\n?)[ \r	]*";
    combiningDiacriticalMarkString = "[\u0300-\u036F]";
    combiningDiacriticalMarksEndRegex = new RegExp(combiningDiacriticalMarkString + "+$");
    tokenRegexString = "(" + spaceRegexString + "+)|" + // whitespace
    (controlSpaceRegexString + "|") + // \whitespace
    "([!-\\[\\]-\u2027\u202A-\uD7FF\uF900-\uFFFF]" + // single codepoint
    (combiningDiacriticalMarkString + "*") + // ...plus accents
    "|[\uD800-\uDBFF][\uDC00-\uDFFF]" + // surrogate pair
    (combiningDiacriticalMarkString + "*") + // ...plus accents
    "|\\\\verb\\*([^]).*?\\4|\\\\verb([^*a-zA-Z]).*?\\5" + // \verb unstarred
    ("|" + controlWordWhitespaceRegexString) + // \macroName + spaces
    ("|" + controlSymbolRegexString + ")");
    Lexer = class {
      constructor(input, settings2) {
        this.input = void 0;
        this.settings = void 0;
        this.tokenRegex = void 0;
        this.catcodes = void 0;
        this.input = input;
        this.settings = settings2;
        this.tokenRegex = new RegExp(tokenRegexString, "g");
        this.catcodes = {
          "%": 14,
          // comment character
          "~": 13
          // active character
        };
      }
      setCatcode(char, code) {
        this.catcodes[char] = code;
      }
      /**
       * This function lexes a single token.
       */
      lex() {
        var input = this.input;
        var pos = this.tokenRegex.lastIndex;
        if (pos === input.length) {
          return new Token("EOF", new SourceLocation(this, pos, pos));
        }
        var match = this.tokenRegex.exec(input);
        if (match === null || match.index !== pos) {
          throw new ParseError("Unexpected character: '" + input[pos] + "'", new Token(input[pos], new SourceLocation(this, pos, pos + 1)));
        }
        var text2 = match[6] || match[3] || (match[2] ? "\\ " : " ");
        if (this.catcodes[text2] === 14) {
          var nlIndex = input.indexOf("\n", this.tokenRegex.lastIndex);
          if (nlIndex === -1) {
            this.tokenRegex.lastIndex = input.length;
            this.settings.reportNonstrict("commentAtEnd", "% comment has no terminating newline; LaTeX would fail because of commenting the end of math mode (e.g. $)");
          } else {
            this.tokenRegex.lastIndex = nlIndex + 1;
          }
          return this.lex();
        }
        return new Token(text2, new SourceLocation(this, pos, this.tokenRegex.lastIndex));
      }
    };
    Namespace = class {
      /**
       * Both arguments are optional.  The first argument is an object of
       * built-in mappings which never change.  The second argument is an object
       * of initial (global-level) mappings, which will constantly change
       * according to any global/top-level `set`s done.
       */
      constructor(builtins, globalMacros) {
        if (builtins === void 0) {
          builtins = {};
        }
        if (globalMacros === void 0) {
          globalMacros = {};
        }
        this.current = void 0;
        this.builtins = void 0;
        this.undefStack = void 0;
        this.current = globalMacros;
        this.builtins = builtins;
        this.undefStack = [];
      }
      /**
       * Start a new nested group, affecting future local `set`s.
       */
      beginGroup() {
        this.undefStack.push({});
      }
      /**
       * End current nested group, restoring values before the group began.
       */
      endGroup() {
        if (this.undefStack.length === 0) {
          throw new ParseError("Unbalanced namespace destruction: attempt to pop global namespace; please report this as a bug");
        }
        var undefs = this.undefStack.pop();
        for (var undef in undefs) {
          if (undefs.hasOwnProperty(undef)) {
            if (undefs[undef] == null) {
              delete this.current[undef];
            } else {
              this.current[undef] = undefs[undef];
            }
          }
        }
      }
      /**
       * Ends all currently nested groups (if any), restoring values before the
       * groups began.  Useful in case of an error in the middle of parsing.
       */
      endGroups() {
        while (this.undefStack.length > 0) {
          this.endGroup();
        }
      }
      /**
       * Detect whether `name` has a definition.  Equivalent to
       * `get(name) != null`.
       */
      has(name) {
        return this.current.hasOwnProperty(name) || this.builtins.hasOwnProperty(name);
      }
      /**
       * Get the current value of a name, or `undefined` if there is no value.
       *
       * Note: Do not use `if (namespace.get(...))` to detect whether a macro
       * is defined, as the definition may be the empty string which evaluates
       * to `false` in JavaScript.  Use `if (namespace.get(...) != null)` or
       * `if (namespace.has(...))`.
       */
      get(name) {
        if (this.current.hasOwnProperty(name)) {
          return this.current[name];
        } else {
          return this.builtins[name];
        }
      }
      /**
       * Set the current value of a name, and optionally set it globally too.
       * Local set() sets the current value and (when appropriate) adds an undo
       * operation to the undo stack.  Global set() may change the undo
       * operation at every level, so takes time linear in their number.
       * A value of undefined means to delete existing definitions.
       */
      set(name, value, global) {
        if (global === void 0) {
          global = false;
        }
        if (global) {
          for (var i2 = 0; i2 < this.undefStack.length; i2++) {
            delete this.undefStack[i2][name];
          }
          if (this.undefStack.length > 0) {
            this.undefStack[this.undefStack.length - 1][name] = value;
          }
        } else {
          var top = this.undefStack[this.undefStack.length - 1];
          if (top && !top.hasOwnProperty(name)) {
            top[name] = this.current[name];
          }
        }
        if (value == null) {
          delete this.current[name];
        } else {
          this.current[name] = value;
        }
      }
    };
    macros = _macros;
    defineMacro("\\noexpand", function(context) {
      var t = context.popToken();
      if (context.isExpandable(t.text)) {
        t.noexpand = true;
        t.treatAsRelax = true;
      }
      return {
        tokens: [t],
        numArgs: 0
      };
    });
    defineMacro("\\expandafter", function(context) {
      var t = context.popToken();
      context.expandOnce(true);
      return {
        tokens: [t],
        numArgs: 0
      };
    });
    defineMacro("\\@firstoftwo", function(context) {
      var args = context.consumeArgs(2);
      return {
        tokens: args[0],
        numArgs: 0
      };
    });
    defineMacro("\\@secondoftwo", function(context) {
      var args = context.consumeArgs(2);
      return {
        tokens: args[1],
        numArgs: 0
      };
    });
    defineMacro("\\@ifnextchar", function(context) {
      var args = context.consumeArgs(3);
      context.consumeSpaces();
      var nextToken = context.future();
      if (args[0].length === 1 && args[0][0].text === nextToken.text) {
        return {
          tokens: args[1],
          numArgs: 0
        };
      } else {
        return {
          tokens: args[2],
          numArgs: 0
        };
      }
    });
    defineMacro("\\@ifstar", "\\@ifnextchar *{\\@firstoftwo{#1}}");
    defineMacro("\\TextOrMath", function(context) {
      var args = context.consumeArgs(2);
      if (context.mode === "text") {
        return {
          tokens: args[0],
          numArgs: 0
        };
      } else {
        return {
          tokens: args[1],
          numArgs: 0
        };
      }
    });
    digitToNumber = {
      "0": 0,
      "1": 1,
      "2": 2,
      "3": 3,
      "4": 4,
      "5": 5,
      "6": 6,
      "7": 7,
      "8": 8,
      "9": 9,
      "a": 10,
      "A": 10,
      "b": 11,
      "B": 11,
      "c": 12,
      "C": 12,
      "d": 13,
      "D": 13,
      "e": 14,
      "E": 14,
      "f": 15,
      "F": 15
    };
    defineMacro("\\char", function(context) {
      var token = context.popToken();
      var base;
      var number = 0;
      if (token.text === "'") {
        base = 8;
        token = context.popToken();
      } else if (token.text === '"') {
        base = 16;
        token = context.popToken();
      } else if (token.text === "`") {
        token = context.popToken();
        if (token.text[0] === "\\") {
          number = token.text.charCodeAt(1);
        } else if (token.text === "EOF") {
          throw new ParseError("\\char` missing argument");
        } else {
          number = token.text.charCodeAt(0);
        }
      } else {
        base = 10;
      }
      if (base) {
        number = digitToNumber[token.text];
        if (number == null || number >= base) {
          throw new ParseError("Invalid base-" + base + " digit " + token.text);
        }
        var digit;
        while ((digit = digitToNumber[context.future().text]) != null && digit < base) {
          number *= base;
          number += digit;
          context.popToken();
        }
      }
      return "\\@char{" + number + "}";
    });
    newcommand = (context, existsOK, nonexistsOK, skipIfExists) => {
      var arg = context.consumeArg().tokens;
      if (arg.length !== 1) {
        throw new ParseError("\\newcommand's first argument must be a macro name");
      }
      var name = arg[0].text;
      var exists = context.isDefined(name);
      if (exists && !existsOK) {
        throw new ParseError("\\newcommand{" + name + "} attempting to redefine " + (name + "; use \\renewcommand"));
      }
      if (!exists && !nonexistsOK) {
        throw new ParseError("\\renewcommand{" + name + "} when command " + name + " does not yet exist; use \\newcommand");
      }
      var numArgs = 0;
      arg = context.consumeArg().tokens;
      if (arg.length === 1 && arg[0].text === "[") {
        var argText = "";
        var token = context.expandNextToken();
        while (token.text !== "]" && token.text !== "EOF") {
          argText += token.text;
          token = context.expandNextToken();
        }
        if (!argText.match(/^\s*[0-9]+\s*$/)) {
          throw new ParseError("Invalid number of arguments: " + argText);
        }
        numArgs = parseInt(argText);
        arg = context.consumeArg().tokens;
      }
      if (!(exists && skipIfExists)) {
        context.macros.set(name, {
          tokens: arg,
          numArgs
        });
      }
      return "";
    };
    defineMacro("\\newcommand", (context) => newcommand(context, false, true, false));
    defineMacro("\\renewcommand", (context) => newcommand(context, true, false, false));
    defineMacro("\\providecommand", (context) => newcommand(context, true, true, true));
    defineMacro("\\message", (context) => {
      var arg = context.consumeArgs(1)[0];
      console.log(arg.reverse().map((token) => token.text).join(""));
      return "";
    });
    defineMacro("\\errmessage", (context) => {
      var arg = context.consumeArgs(1)[0];
      console.error(arg.reverse().map((token) => token.text).join(""));
      return "";
    });
    defineMacro("\\show", (context) => {
      var tok = context.popToken();
      var name = tok.text;
      console.log(tok, context.macros.get(name), functions[name], symbols.math[name], symbols.text[name]);
      return "";
    });
    defineMacro("\\bgroup", "{");
    defineMacro("\\egroup", "}");
    defineMacro("~", "\\nobreakspace");
    defineMacro("\\lq", "`");
    defineMacro("\\rq", "'");
    defineMacro("\\aa", "\\r a");
    defineMacro("\\AA", "\\r A");
    defineMacro("\\textcopyright", "\\html@mathml{\\textcircled{c}}{\\char`\xA9}");
    defineMacro("\\copyright", "\\TextOrMath{\\textcopyright}{\\text{\\textcopyright}}");
    defineMacro("\\textregistered", "\\html@mathml{\\textcircled{\\scriptsize R}}{\\char`\xAE}");
    defineMacro("\u212C", "\\mathscr{B}");
    defineMacro("\u2130", "\\mathscr{E}");
    defineMacro("\u2131", "\\mathscr{F}");
    defineMacro("\u210B", "\\mathscr{H}");
    defineMacro("\u2110", "\\mathscr{I}");
    defineMacro("\u2112", "\\mathscr{L}");
    defineMacro("\u2133", "\\mathscr{M}");
    defineMacro("\u211B", "\\mathscr{R}");
    defineMacro("\u212D", "\\mathfrak{C}");
    defineMacro("\u210C", "\\mathfrak{H}");
    defineMacro("\u2128", "\\mathfrak{Z}");
    defineMacro("\\Bbbk", "\\Bbb{k}");
    defineMacro("\\llap", "\\mathllap{\\textrm{#1}}");
    defineMacro("\\rlap", "\\mathrlap{\\textrm{#1}}");
    defineMacro("\\clap", "\\mathclap{\\textrm{#1}}");
    defineMacro("\\mathstrut", "\\vphantom{(}");
    defineMacro("\\underbar", "\\underline{\\text{#1}}");
    defineMacro("\\not", '\\html@mathml{\\mathrel{\\mathrlap\\@not}\\nobreak}{\\char"338}');
    defineMacro("\\neq", "\\html@mathml{\\mathrel{\\not=}}{\\mathrel{\\char`\u2260}}");
    defineMacro("\\ne", "\\neq");
    defineMacro("\u2260", "\\neq");
    defineMacro("\\notin", "\\html@mathml{\\mathrel{{\\in}\\mathllap{/\\mskip1mu}}}{\\mathrel{\\char`\u2209}}");
    defineMacro("\u2209", "\\notin");
    defineMacro("\u2258", "\\html@mathml{\\mathrel{=\\kern{-1em}\\raisebox{0.4em}{$\\scriptsize\\frown$}}}{\\mathrel{\\char`\u2258}}");
    defineMacro("\u2259", "\\html@mathml{\\stackrel{\\tiny\\wedge}{=}}{\\mathrel{\\char`\u2258}}");
    defineMacro("\u225A", "\\html@mathml{\\stackrel{\\tiny\\vee}{=}}{\\mathrel{\\char`\u225A}}");
    defineMacro("\u225B", "\\html@mathml{\\stackrel{\\scriptsize\\star}{=}}{\\mathrel{\\char`\u225B}}");
    defineMacro("\u225D", "\\html@mathml{\\stackrel{\\tiny\\mathrm{def}}{=}}{\\mathrel{\\char`\u225D}}");
    defineMacro("\u225E", "\\html@mathml{\\stackrel{\\tiny\\mathrm{m}}{=}}{\\mathrel{\\char`\u225E}}");
    defineMacro("\u225F", "\\html@mathml{\\stackrel{\\tiny?}{=}}{\\mathrel{\\char`\u225F}}");
    defineMacro("\u27C2", "\\perp");
    defineMacro("\u203C", "\\mathclose{!\\mkern-0.8mu!}");
    defineMacro("\u220C", "\\notni");
    defineMacro("\u231C", "\\ulcorner");
    defineMacro("\u231D", "\\urcorner");
    defineMacro("\u231E", "\\llcorner");
    defineMacro("\u231F", "\\lrcorner");
    defineMacro("\xA9", "\\copyright");
    defineMacro("\xAE", "\\textregistered");
    defineMacro("\\ulcorner", '\\html@mathml{\\@ulcorner}{\\mathop{\\char"231c}}');
    defineMacro("\\urcorner", '\\html@mathml{\\@urcorner}{\\mathop{\\char"231d}}');
    defineMacro("\\llcorner", '\\html@mathml{\\@llcorner}{\\mathop{\\char"231e}}');
    defineMacro("\\lrcorner", '\\html@mathml{\\@lrcorner}{\\mathop{\\char"231f}}');
    defineMacro("\\vdots", "{\\varvdots\\rule{0pt}{15pt}}");
    defineMacro("\u22EE", "\\vdots");
    defineMacro("\\varGamma", "\\mathit{\\Gamma}");
    defineMacro("\\varDelta", "\\mathit{\\Delta}");
    defineMacro("\\varTheta", "\\mathit{\\Theta}");
    defineMacro("\\varLambda", "\\mathit{\\Lambda}");
    defineMacro("\\varXi", "\\mathit{\\Xi}");
    defineMacro("\\varPi", "\\mathit{\\Pi}");
    defineMacro("\\varSigma", "\\mathit{\\Sigma}");
    defineMacro("\\varUpsilon", "\\mathit{\\Upsilon}");
    defineMacro("\\varPhi", "\\mathit{\\Phi}");
    defineMacro("\\varPsi", "\\mathit{\\Psi}");
    defineMacro("\\varOmega", "\\mathit{\\Omega}");
    defineMacro("\\substack", "\\begin{subarray}{c}#1\\end{subarray}");
    defineMacro("\\colon", "\\nobreak\\mskip2mu\\mathpunct{}\\mathchoice{\\mkern-3mu}{\\mkern-3mu}{}{}{:}\\mskip6mu\\relax");
    defineMacro("\\boxed", "\\fbox{$\\displaystyle{#1}$}");
    defineMacro("\\iff", "\\DOTSB\\;\\Longleftrightarrow\\;");
    defineMacro("\\implies", "\\DOTSB\\;\\Longrightarrow\\;");
    defineMacro("\\impliedby", "\\DOTSB\\;\\Longleftarrow\\;");
    defineMacro("\\dddot", "{\\overset{\\raisebox{-0.1ex}{\\normalsize ...}}{#1}}");
    defineMacro("\\ddddot", "{\\overset{\\raisebox{-0.1ex}{\\normalsize ....}}{#1}}");
    dotsByToken = {
      ",": "\\dotsc",
      "\\not": "\\dotsb",
      // \keybin@ checks for the following:
      "+": "\\dotsb",
      "=": "\\dotsb",
      "<": "\\dotsb",
      ">": "\\dotsb",
      "-": "\\dotsb",
      "*": "\\dotsb",
      ":": "\\dotsb",
      // Symbols whose definition starts with \DOTSB:
      "\\DOTSB": "\\dotsb",
      "\\coprod": "\\dotsb",
      "\\bigvee": "\\dotsb",
      "\\bigwedge": "\\dotsb",
      "\\biguplus": "\\dotsb",
      "\\bigcap": "\\dotsb",
      "\\bigcup": "\\dotsb",
      "\\prod": "\\dotsb",
      "\\sum": "\\dotsb",
      "\\bigotimes": "\\dotsb",
      "\\bigoplus": "\\dotsb",
      "\\bigodot": "\\dotsb",
      "\\bigsqcup": "\\dotsb",
      "\\And": "\\dotsb",
      "\\longrightarrow": "\\dotsb",
      "\\Longrightarrow": "\\dotsb",
      "\\longleftarrow": "\\dotsb",
      "\\Longleftarrow": "\\dotsb",
      "\\longleftrightarrow": "\\dotsb",
      "\\Longleftrightarrow": "\\dotsb",
      "\\mapsto": "\\dotsb",
      "\\longmapsto": "\\dotsb",
      "\\hookrightarrow": "\\dotsb",
      "\\doteq": "\\dotsb",
      // Symbols whose definition starts with \mathbin:
      "\\mathbin": "\\dotsb",
      // Symbols whose definition starts with \mathrel:
      "\\mathrel": "\\dotsb",
      "\\relbar": "\\dotsb",
      "\\Relbar": "\\dotsb",
      "\\xrightarrow": "\\dotsb",
      "\\xleftarrow": "\\dotsb",
      // Symbols whose definition starts with \DOTSI:
      "\\DOTSI": "\\dotsi",
      "\\int": "\\dotsi",
      "\\oint": "\\dotsi",
      "\\iint": "\\dotsi",
      "\\iiint": "\\dotsi",
      "\\iiiint": "\\dotsi",
      "\\idotsint": "\\dotsi",
      // Symbols whose definition starts with \DOTSX:
      "\\DOTSX": "\\dotsx"
    };
    dotsbGroups = /* @__PURE__ */ new Set(["bin", "rel"]);
    defineMacro("\\dots", function(context) {
      var thedots = "\\dotso";
      var next = context.expandAfterFuture().text;
      if (next in dotsByToken) {
        thedots = dotsByToken[next];
      } else if (next.slice(0, 4) === "\\not") {
        thedots = "\\dotsb";
      } else if (next in symbols.math) {
        if (dotsbGroups.has(symbols.math[next].group)) {
          thedots = "\\dotsb";
        }
      }
      return thedots;
    });
    spaceAfterDots = {
      // \rightdelim@ checks for the following:
      ")": true,
      "]": true,
      "\\rbrack": true,
      "\\}": true,
      "\\rbrace": true,
      "\\rangle": true,
      "\\rceil": true,
      "\\rfloor": true,
      "\\rgroup": true,
      "\\rmoustache": true,
      "\\right": true,
      "\\bigr": true,
      "\\biggr": true,
      "\\Bigr": true,
      "\\Biggr": true,
      // \extra@ also tests for the following:
      "$": true,
      // \extrap@ checks for the following:
      ";": true,
      ".": true,
      ",": true
    };
    defineMacro("\\dotso", function(context) {
      var next = context.future().text;
      if (next in spaceAfterDots) {
        return "\\ldots\\,";
      } else {
        return "\\ldots";
      }
    });
    defineMacro("\\dotsc", function(context) {
      var next = context.future().text;
      if (next in spaceAfterDots && next !== ",") {
        return "\\ldots\\,";
      } else {
        return "\\ldots";
      }
    });
    defineMacro("\\cdots", function(context) {
      var next = context.future().text;
      if (next in spaceAfterDots) {
        return "\\@cdots\\,";
      } else {
        return "\\@cdots";
      }
    });
    defineMacro("\\dotsb", "\\cdots");
    defineMacro("\\dotsm", "\\cdots");
    defineMacro("\\dotsi", "\\!\\cdots");
    defineMacro("\\dotsx", "\\ldots\\,");
    defineMacro("\\DOTSI", "\\relax");
    defineMacro("\\DOTSB", "\\relax");
    defineMacro("\\DOTSX", "\\relax");
    defineMacro("\\tmspace", "\\TextOrMath{\\kern#1#3}{\\mskip#1#2}\\relax");
    defineMacro("\\,", "\\tmspace+{3mu}{.1667em}");
    defineMacro("\\thinspace", "\\,");
    defineMacro("\\>", "\\mskip{4mu}");
    defineMacro("\\:", "\\tmspace+{4mu}{.2222em}");
    defineMacro("\\medspace", "\\:");
    defineMacro("\\;", "\\tmspace+{5mu}{.2777em}");
    defineMacro("\\thickspace", "\\;");
    defineMacro("\\!", "\\tmspace-{3mu}{.1667em}");
    defineMacro("\\negthinspace", "\\!");
    defineMacro("\\negmedspace", "\\tmspace-{4mu}{.2222em}");
    defineMacro("\\negthickspace", "\\tmspace-{5mu}{.277em}");
    defineMacro("\\enspace", "\\kern.5em ");
    defineMacro("\\enskip", "\\hskip.5em\\relax");
    defineMacro("\\quad", "\\hskip1em\\relax");
    defineMacro("\\qquad", "\\hskip2em\\relax");
    defineMacro("\\tag", "\\@ifstar\\tag@literal\\tag@paren");
    defineMacro("\\tag@paren", "\\tag@literal{({#1})}");
    defineMacro("\\tag@literal", (context) => {
      if (context.macros.get("\\df@tag")) {
        throw new ParseError("Multiple \\tag");
      }
      return "\\gdef\\df@tag{\\text{#1}}";
    });
    defineMacro("\\bmod", "\\mathchoice{\\mskip1mu}{\\mskip1mu}{\\mskip5mu}{\\mskip5mu}\\mathbin{\\rm mod}\\mathchoice{\\mskip1mu}{\\mskip1mu}{\\mskip5mu}{\\mskip5mu}");
    defineMacro("\\pod", "\\allowbreak\\mathchoice{\\mkern18mu}{\\mkern8mu}{\\mkern8mu}{\\mkern8mu}(#1)");
    defineMacro("\\pmod", "\\pod{{\\rm mod}\\mkern6mu#1}");
    defineMacro("\\mod", "\\allowbreak\\mathchoice{\\mkern18mu}{\\mkern12mu}{\\mkern12mu}{\\mkern12mu}{\\rm mod}\\,\\,#1");
    defineMacro("\\newline", "\\\\\\relax");
    defineMacro("\\TeX", "\\textrm{\\html@mathml{T\\kern-.1667em\\raisebox{-.5ex}{E}\\kern-.125emX}{TeX}}");
    latexRaiseA = makeEm(fontMetricsData["Main-Regular"]["T".charCodeAt(0)][1] - 0.7 * fontMetricsData["Main-Regular"]["A".charCodeAt(0)][1]);
    defineMacro("\\LaTeX", "\\textrm{\\html@mathml{" + ("L\\kern-.36em\\raisebox{" + latexRaiseA + "}{\\scriptstyle A}") + "\\kern-.15em\\TeX}{LaTeX}}");
    defineMacro("\\KaTeX", "\\textrm{\\html@mathml{" + ("K\\kern-.17em\\raisebox{" + latexRaiseA + "}{\\scriptstyle A}") + "\\kern-.15em\\TeX}{KaTeX}}");
    defineMacro("\\hspace", "\\@ifstar\\@hspacer\\@hspace");
    defineMacro("\\@hspace", "\\hskip #1\\relax");
    defineMacro("\\@hspacer", "\\rule{0pt}{0pt}\\hskip #1\\relax");
    defineMacro("\\ordinarycolon", ":");
    defineMacro("\\vcentcolon", "\\mathrel{\\mathop\\ordinarycolon}");
    defineMacro("\\dblcolon", '\\html@mathml{\\mathrel{\\vcentcolon\\mathrel{\\mkern-.9mu}\\vcentcolon}}{\\mathop{\\char"2237}}');
    defineMacro("\\coloneqq", '\\html@mathml{\\mathrel{\\vcentcolon\\mathrel{\\mkern-1.2mu}=}}{\\mathop{\\char"2254}}');
    defineMacro("\\Coloneqq", '\\html@mathml{\\mathrel{\\dblcolon\\mathrel{\\mkern-1.2mu}=}}{\\mathop{\\char"2237\\char"3d}}');
    defineMacro("\\coloneq", '\\html@mathml{\\mathrel{\\vcentcolon\\mathrel{\\mkern-1.2mu}\\mathrel{-}}}{\\mathop{\\char"3a\\char"2212}}');
    defineMacro("\\Coloneq", '\\html@mathml{\\mathrel{\\dblcolon\\mathrel{\\mkern-1.2mu}\\mathrel{-}}}{\\mathop{\\char"2237\\char"2212}}');
    defineMacro("\\eqqcolon", '\\html@mathml{\\mathrel{=\\mathrel{\\mkern-1.2mu}\\vcentcolon}}{\\mathop{\\char"2255}}');
    defineMacro("\\Eqqcolon", '\\html@mathml{\\mathrel{=\\mathrel{\\mkern-1.2mu}\\dblcolon}}{\\mathop{\\char"3d\\char"2237}}');
    defineMacro("\\eqcolon", '\\html@mathml{\\mathrel{\\mathrel{-}\\mathrel{\\mkern-1.2mu}\\vcentcolon}}{\\mathop{\\char"2239}}');
    defineMacro("\\Eqcolon", '\\html@mathml{\\mathrel{\\mathrel{-}\\mathrel{\\mkern-1.2mu}\\dblcolon}}{\\mathop{\\char"2212\\char"2237}}');
    defineMacro("\\colonapprox", '\\html@mathml{\\mathrel{\\vcentcolon\\mathrel{\\mkern-1.2mu}\\approx}}{\\mathop{\\char"3a\\char"2248}}');
    defineMacro("\\Colonapprox", '\\html@mathml{\\mathrel{\\dblcolon\\mathrel{\\mkern-1.2mu}\\approx}}{\\mathop{\\char"2237\\char"2248}}');
    defineMacro("\\colonsim", '\\html@mathml{\\mathrel{\\vcentcolon\\mathrel{\\mkern-1.2mu}\\sim}}{\\mathop{\\char"3a\\char"223c}}');
    defineMacro("\\Colonsim", '\\html@mathml{\\mathrel{\\dblcolon\\mathrel{\\mkern-1.2mu}\\sim}}{\\mathop{\\char"2237\\char"223c}}');
    defineMacro("\u2237", "\\dblcolon");
    defineMacro("\u2239", "\\eqcolon");
    defineMacro("\u2254", "\\coloneqq");
    defineMacro("\u2255", "\\eqqcolon");
    defineMacro("\u2A74", "\\Coloneqq");
    defineMacro("\\ratio", "\\vcentcolon");
    defineMacro("\\coloncolon", "\\dblcolon");
    defineMacro("\\colonequals", "\\coloneqq");
    defineMacro("\\coloncolonequals", "\\Coloneqq");
    defineMacro("\\equalscolon", "\\eqqcolon");
    defineMacro("\\equalscoloncolon", "\\Eqqcolon");
    defineMacro("\\colonminus", "\\coloneq");
    defineMacro("\\coloncolonminus", "\\Coloneq");
    defineMacro("\\minuscolon", "\\eqcolon");
    defineMacro("\\minuscoloncolon", "\\Eqcolon");
    defineMacro("\\coloncolonapprox", "\\Colonapprox");
    defineMacro("\\coloncolonsim", "\\Colonsim");
    defineMacro("\\simcolon", "\\mathrel{\\sim\\mathrel{\\mkern-1.2mu}\\vcentcolon}");
    defineMacro("\\simcoloncolon", "\\mathrel{\\sim\\mathrel{\\mkern-1.2mu}\\dblcolon}");
    defineMacro("\\approxcolon", "\\mathrel{\\approx\\mathrel{\\mkern-1.2mu}\\vcentcolon}");
    defineMacro("\\approxcoloncolon", "\\mathrel{\\approx\\mathrel{\\mkern-1.2mu}\\dblcolon}");
    defineMacro("\\notni", "\\html@mathml{\\not\\ni}{\\mathrel{\\char`\u220C}}");
    defineMacro("\\limsup", "\\DOTSB\\operatorname*{lim\\,sup}");
    defineMacro("\\liminf", "\\DOTSB\\operatorname*{lim\\,inf}");
    defineMacro("\\injlim", "\\DOTSB\\operatorname*{inj\\,lim}");
    defineMacro("\\projlim", "\\DOTSB\\operatorname*{proj\\,lim}");
    defineMacro("\\varlimsup", "\\DOTSB\\operatorname*{\\overline{lim}}");
    defineMacro("\\varliminf", "\\DOTSB\\operatorname*{\\underline{lim}}");
    defineMacro("\\varinjlim", "\\DOTSB\\operatorname*{\\underrightarrow{lim}}");
    defineMacro("\\varprojlim", "\\DOTSB\\operatorname*{\\underleftarrow{lim}}");
    defineMacro("\\gvertneqq", "\\html@mathml{\\@gvertneqq}{\u2269}");
    defineMacro("\\lvertneqq", "\\html@mathml{\\@lvertneqq}{\u2268}");
    defineMacro("\\ngeqq", "\\html@mathml{\\@ngeqq}{\u2271}");
    defineMacro("\\ngeqslant", "\\html@mathml{\\@ngeqslant}{\u2271}");
    defineMacro("\\nleqq", "\\html@mathml{\\@nleqq}{\u2270}");
    defineMacro("\\nleqslant", "\\html@mathml{\\@nleqslant}{\u2270}");
    defineMacro("\\nshortmid", "\\html@mathml{\\@nshortmid}{\u2224}");
    defineMacro("\\nshortparallel", "\\html@mathml{\\@nshortparallel}{\u2226}");
    defineMacro("\\nsubseteqq", "\\html@mathml{\\@nsubseteqq}{\u2288}");
    defineMacro("\\nsupseteqq", "\\html@mathml{\\@nsupseteqq}{\u2289}");
    defineMacro("\\varsubsetneq", "\\html@mathml{\\@varsubsetneq}{\u228A}");
    defineMacro("\\varsubsetneqq", "\\html@mathml{\\@varsubsetneqq}{\u2ACB}");
    defineMacro("\\varsupsetneq", "\\html@mathml{\\@varsupsetneq}{\u228B}");
    defineMacro("\\varsupsetneqq", "\\html@mathml{\\@varsupsetneqq}{\u2ACC}");
    defineMacro("\\imath", "\\html@mathml{\\@imath}{\u0131}");
    defineMacro("\\jmath", "\\html@mathml{\\@jmath}{\u0237}");
    defineMacro("\\llbracket", "\\html@mathml{\\mathopen{[\\mkern-3.2mu[}}{\\mathopen{\\char`\u27E6}}");
    defineMacro("\\rrbracket", "\\html@mathml{\\mathclose{]\\mkern-3.2mu]}}{\\mathclose{\\char`\u27E7}}");
    defineMacro("\u27E6", "\\llbracket");
    defineMacro("\u27E7", "\\rrbracket");
    defineMacro("\\lBrace", "\\html@mathml{\\mathopen{\\{\\mkern-3.2mu[}}{\\mathopen{\\char`\u2983}}");
    defineMacro("\\rBrace", "\\html@mathml{\\mathclose{]\\mkern-3.2mu\\}}}{\\mathclose{\\char`\u2984}}");
    defineMacro("\u2983", "\\lBrace");
    defineMacro("\u2984", "\\rBrace");
    defineMacro("\\minuso", "\\mathbin{\\html@mathml{{\\mathrlap{\\mathchoice{\\kern{0.145em}}{\\kern{0.145em}}{\\kern{0.1015em}}{\\kern{0.0725em}}\\circ}{-}}}{\\char`\u29B5}}");
    defineMacro("\u29B5", "\\minuso");
    defineMacro("\\darr", "\\downarrow");
    defineMacro("\\dArr", "\\Downarrow");
    defineMacro("\\Darr", "\\Downarrow");
    defineMacro("\\lang", "\\langle");
    defineMacro("\\rang", "\\rangle");
    defineMacro("\\uarr", "\\uparrow");
    defineMacro("\\uArr", "\\Uparrow");
    defineMacro("\\Uarr", "\\Uparrow");
    defineMacro("\\N", "\\mathbb{N}");
    defineMacro("\\R", "\\mathbb{R}");
    defineMacro("\\Z", "\\mathbb{Z}");
    defineMacro("\\alef", "\\aleph");
    defineMacro("\\alefsym", "\\aleph");
    defineMacro("\\Alpha", "\\mathrm{A}");
    defineMacro("\\Beta", "\\mathrm{B}");
    defineMacro("\\bull", "\\bullet");
    defineMacro("\\Chi", "\\mathrm{X}");
    defineMacro("\\clubs", "\\clubsuit");
    defineMacro("\\cnums", "\\mathbb{C}");
    defineMacro("\\Complex", "\\mathbb{C}");
    defineMacro("\\Dagger", "\\ddagger");
    defineMacro("\\diamonds", "\\diamondsuit");
    defineMacro("\\empty", "\\emptyset");
    defineMacro("\\Epsilon", "\\mathrm{E}");
    defineMacro("\\Eta", "\\mathrm{H}");
    defineMacro("\\exist", "\\exists");
    defineMacro("\\harr", "\\leftrightarrow");
    defineMacro("\\hArr", "\\Leftrightarrow");
    defineMacro("\\Harr", "\\Leftrightarrow");
    defineMacro("\\hearts", "\\heartsuit");
    defineMacro("\\image", "\\Im");
    defineMacro("\\infin", "\\infty");
    defineMacro("\\Iota", "\\mathrm{I}");
    defineMacro("\\isin", "\\in");
    defineMacro("\\Kappa", "\\mathrm{K}");
    defineMacro("\\larr", "\\leftarrow");
    defineMacro("\\lArr", "\\Leftarrow");
    defineMacro("\\Larr", "\\Leftarrow");
    defineMacro("\\lrarr", "\\leftrightarrow");
    defineMacro("\\lrArr", "\\Leftrightarrow");
    defineMacro("\\Lrarr", "\\Leftrightarrow");
    defineMacro("\\Mu", "\\mathrm{M}");
    defineMacro("\\natnums", "\\mathbb{N}");
    defineMacro("\\Nu", "\\mathrm{N}");
    defineMacro("\\Omicron", "\\mathrm{O}");
    defineMacro("\\plusmn", "\\pm");
    defineMacro("\\rarr", "\\rightarrow");
    defineMacro("\\rArr", "\\Rightarrow");
    defineMacro("\\Rarr", "\\Rightarrow");
    defineMacro("\\real", "\\Re");
    defineMacro("\\reals", "\\mathbb{R}");
    defineMacro("\\Reals", "\\mathbb{R}");
    defineMacro("\\Rho", "\\mathrm{P}");
    defineMacro("\\sdot", "\\cdot");
    defineMacro("\\sect", "\\S");
    defineMacro("\\spades", "\\spadesuit");
    defineMacro("\\sub", "\\subset");
    defineMacro("\\sube", "\\subseteq");
    defineMacro("\\supe", "\\supseteq");
    defineMacro("\\Tau", "\\mathrm{T}");
    defineMacro("\\thetasym", "\\vartheta");
    defineMacro("\\weierp", "\\wp");
    defineMacro("\\Zeta", "\\mathrm{Z}");
    defineMacro("\\argmin", "\\DOTSB\\operatorname*{arg\\,min}");
    defineMacro("\\argmax", "\\DOTSB\\operatorname*{arg\\,max}");
    defineMacro("\\plim", "\\DOTSB\\mathop{\\operatorname{plim}}\\limits");
    defineMacro("\\bra", "\\mathinner{\\langle{#1}|}");
    defineMacro("\\ket", "\\mathinner{|{#1}\\rangle}");
    defineMacro("\\braket", "\\mathinner{\\langle{#1}\\rangle}");
    defineMacro("\\Bra", "\\left\\langle#1\\right|");
    defineMacro("\\Ket", "\\left|#1\\right\\rangle");
    braketHelper = (one) => (context) => {
      var left = context.consumeArg().tokens;
      var middle = context.consumeArg().tokens;
      var middleDouble = context.consumeArg().tokens;
      var right = context.consumeArg().tokens;
      var oldMiddle = context.macros.get("|");
      var oldMiddleDouble = context.macros.get("\\|");
      context.macros.beginGroup();
      var midMacro = (double) => (context2) => {
        if (one) {
          context2.macros.set("|", oldMiddle);
          if (middleDouble.length) {
            context2.macros.set("\\|", oldMiddleDouble);
          }
        }
        var doubled = double;
        if (!double && middleDouble.length) {
          var nextToken = context2.future();
          if (nextToken.text === "|") {
            context2.popToken();
            doubled = true;
          }
        }
        return {
          tokens: doubled ? middleDouble : middle,
          numArgs: 0
        };
      };
      context.macros.set("|", midMacro(false));
      if (middleDouble.length) {
        context.macros.set("\\|", midMacro(true));
      }
      var arg = context.consumeArg().tokens;
      var expanded = context.expandTokens([
        ...right,
        ...arg,
        ...left
        // reversed
      ]);
      context.macros.endGroup();
      return {
        tokens: expanded.reverse(),
        numArgs: 0
      };
    };
    defineMacro("\\bra@ket", braketHelper(false));
    defineMacro("\\bra@set", braketHelper(true));
    defineMacro("\\Braket", "\\bra@ket{\\left\\langle}{\\,\\middle\\vert\\,}{\\,\\middle\\vert\\,}{\\right\\rangle}");
    defineMacro("\\Set", "\\bra@set{\\left\\{\\:}{\\;\\middle\\vert\\;}{\\;\\middle\\Vert\\;}{\\:\\right\\}}");
    defineMacro("\\set", "\\bra@set{\\{\\,}{\\mid}{}{\\,\\}}");
    defineMacro("\\angln", "{\\angl n}");
    defineMacro("\\blue", "\\textcolor{##6495ed}{#1}");
    defineMacro("\\orange", "\\textcolor{##ffa500}{#1}");
    defineMacro("\\pink", "\\textcolor{##ff00af}{#1}");
    defineMacro("\\red", "\\textcolor{##df0030}{#1}");
    defineMacro("\\green", "\\textcolor{##28ae7b}{#1}");
    defineMacro("\\gray", "\\textcolor{gray}{#1}");
    defineMacro("\\purple", "\\textcolor{##9d38bd}{#1}");
    defineMacro("\\blueA", "\\textcolor{##ccfaff}{#1}");
    defineMacro("\\blueB", "\\textcolor{##80f6ff}{#1}");
    defineMacro("\\blueC", "\\textcolor{##63d9ea}{#1}");
    defineMacro("\\blueD", "\\textcolor{##11accd}{#1}");
    defineMacro("\\blueE", "\\textcolor{##0c7f99}{#1}");
    defineMacro("\\tealA", "\\textcolor{##94fff5}{#1}");
    defineMacro("\\tealB", "\\textcolor{##26edd5}{#1}");
    defineMacro("\\tealC", "\\textcolor{##01d1c1}{#1}");
    defineMacro("\\tealD", "\\textcolor{##01a995}{#1}");
    defineMacro("\\tealE", "\\textcolor{##208170}{#1}");
    defineMacro("\\greenA", "\\textcolor{##b6ffb0}{#1}");
    defineMacro("\\greenB", "\\textcolor{##8af281}{#1}");
    defineMacro("\\greenC", "\\textcolor{##74cf70}{#1}");
    defineMacro("\\greenD", "\\textcolor{##1fab54}{#1}");
    defineMacro("\\greenE", "\\textcolor{##0d923f}{#1}");
    defineMacro("\\goldA", "\\textcolor{##ffd0a9}{#1}");
    defineMacro("\\goldB", "\\textcolor{##ffbb71}{#1}");
    defineMacro("\\goldC", "\\textcolor{##ff9c39}{#1}");
    defineMacro("\\goldD", "\\textcolor{##e07d10}{#1}");
    defineMacro("\\goldE", "\\textcolor{##a75a05}{#1}");
    defineMacro("\\redA", "\\textcolor{##fca9a9}{#1}");
    defineMacro("\\redB", "\\textcolor{##ff8482}{#1}");
    defineMacro("\\redC", "\\textcolor{##f9685d}{#1}");
    defineMacro("\\redD", "\\textcolor{##e84d39}{#1}");
    defineMacro("\\redE", "\\textcolor{##bc2612}{#1}");
    defineMacro("\\maroonA", "\\textcolor{##ffbde0}{#1}");
    defineMacro("\\maroonB", "\\textcolor{##ff92c6}{#1}");
    defineMacro("\\maroonC", "\\textcolor{##ed5fa6}{#1}");
    defineMacro("\\maroonD", "\\textcolor{##ca337c}{#1}");
    defineMacro("\\maroonE", "\\textcolor{##9e034e}{#1}");
    defineMacro("\\purpleA", "\\textcolor{##ddd7ff}{#1}");
    defineMacro("\\purpleB", "\\textcolor{##c6b9fc}{#1}");
    defineMacro("\\purpleC", "\\textcolor{##aa87ff}{#1}");
    defineMacro("\\purpleD", "\\textcolor{##7854ab}{#1}");
    defineMacro("\\purpleE", "\\textcolor{##543b78}{#1}");
    defineMacro("\\mintA", "\\textcolor{##f5f9e8}{#1}");
    defineMacro("\\mintB", "\\textcolor{##edf2df}{#1}");
    defineMacro("\\mintC", "\\textcolor{##e0e5cc}{#1}");
    defineMacro("\\grayA", "\\textcolor{##f6f7f7}{#1}");
    defineMacro("\\grayB", "\\textcolor{##f0f1f2}{#1}");
    defineMacro("\\grayC", "\\textcolor{##e3e5e6}{#1}");
    defineMacro("\\grayD", "\\textcolor{##d6d8da}{#1}");
    defineMacro("\\grayE", "\\textcolor{##babec2}{#1}");
    defineMacro("\\grayF", "\\textcolor{##888d93}{#1}");
    defineMacro("\\grayG", "\\textcolor{##626569}{#1}");
    defineMacro("\\grayH", "\\textcolor{##3b3e40}{#1}");
    defineMacro("\\grayI", "\\textcolor{##21242c}{#1}");
    defineMacro("\\kaBlue", "\\textcolor{##314453}{#1}");
    defineMacro("\\kaGreen", "\\textcolor{##71B307}{#1}");
    implicitCommands = {
      "^": true,
      // Parser.js
      "_": true,
      // Parser.js
      "\\limits": true,
      // Parser.js
      "\\nolimits": true
      // Parser.js
    };
    MacroExpander = class {
      constructor(input, settings2, mode) {
        this.settings = void 0;
        this.expansionCount = void 0;
        this.lexer = void 0;
        this.macros = void 0;
        this.stack = void 0;
        this.mode = void 0;
        this.settings = settings2;
        this.expansionCount = 0;
        this.feed(input);
        this.macros = new Namespace(macros, settings2.macros);
        this.mode = mode;
        this.stack = [];
      }
      /**
       * Feed a new input string to the same MacroExpander
       * (with existing macros etc.).
       */
      feed(input) {
        this.lexer = new Lexer(input, this.settings);
      }
      /**
       * Switches between "text" and "math" modes.
       */
      switchMode(newMode) {
        this.mode = newMode;
      }
      /**
       * Start a new group nesting within all namespaces.
       */
      beginGroup() {
        this.macros.beginGroup();
      }
      /**
       * End current group nesting within all namespaces.
       */
      endGroup() {
        this.macros.endGroup();
      }
      /**
       * Ends all currently nested groups (if any), restoring values before the
       * groups began.  Useful in case of an error in the middle of parsing.
       */
      endGroups() {
        this.macros.endGroups();
      }
      /**
       * Returns the topmost token on the stack, without expanding it.
       * Similar in behavior to TeX's `\futurelet`.
       */
      future() {
        if (this.stack.length === 0) {
          this.pushToken(this.lexer.lex());
        }
        return this.stack[this.stack.length - 1];
      }
      /**
       * Remove and return the next unexpanded token.
       */
      popToken() {
        this.future();
        return this.stack.pop();
      }
      /**
       * Add a given token to the token stack.  In particular, this get be used
       * to put back a token returned from one of the other methods.
       */
      pushToken(token) {
        this.stack.push(token);
      }
      /**
       * Append an array of tokens to the token stack.
       */
      pushTokens(tokens) {
        this.stack.push(...tokens);
      }
      /**
       * Find an macro argument without expanding tokens and append the array of
       * tokens to the token stack. Uses Token as a container for the result.
       */
      scanArgument(isOptional) {
        var start;
        var end;
        var tokens;
        if (isOptional) {
          this.consumeSpaces();
          if (this.future().text !== "[") {
            return null;
          }
          start = this.popToken();
          ({
            tokens,
            end
          } = this.consumeArg(["]"]));
        } else {
          ({
            tokens,
            start,
            end
          } = this.consumeArg());
        }
        this.pushToken(new Token("EOF", end.loc));
        this.pushTokens(tokens);
        return new Token("", SourceLocation.range(start, end));
      }
      /**
       * Consume all following space tokens, without expansion.
       */
      consumeSpaces() {
        for (; ; ) {
          var token = this.future();
          if (token.text === " ") {
            this.stack.pop();
          } else {
            break;
          }
        }
      }
      /**
       * Consume an argument from the token stream, and return the resulting array
       * of tokens and start/end token.
       */
      consumeArg(delims) {
        var tokens = [];
        var isDelimited = delims && delims.length > 0;
        if (!isDelimited) {
          this.consumeSpaces();
        }
        var start = this.future();
        var tok;
        var depth = 0;
        var match = 0;
        do {
          tok = this.popToken();
          tokens.push(tok);
          if (tok.text === "{") {
            ++depth;
          } else if (tok.text === "}") {
            --depth;
            if (depth === -1) {
              throw new ParseError("Extra }", tok);
            }
          } else if (tok.text === "EOF") {
            throw new ParseError("Unexpected end of input in a macro argument, expected '" + (delims && isDelimited ? delims[match] : "}") + "'", tok);
          }
          if (delims && isDelimited) {
            if ((depth === 0 || depth === 1 && delims[match] === "{") && tok.text === delims[match]) {
              ++match;
              if (match === delims.length) {
                tokens.splice(-match, match);
                break;
              }
            } else {
              match = 0;
            }
          }
        } while (depth !== 0 || isDelimited);
        if (start.text === "{" && tokens[tokens.length - 1].text === "}") {
          tokens.pop();
          tokens.shift();
        }
        tokens.reverse();
        return {
          tokens,
          start,
          end: tok
        };
      }
      /**
       * Consume the specified number of (delimited) arguments from the token
       * stream and return the resulting array of arguments.
       */
      consumeArgs(numArgs, delimiters2) {
        if (delimiters2) {
          if (delimiters2.length !== numArgs + 1) {
            throw new ParseError("The length of delimiters doesn't match the number of args!");
          }
          var delims = delimiters2[0];
          for (var i2 = 0; i2 < delims.length; i2++) {
            var tok = this.popToken();
            if (delims[i2] !== tok.text) {
              throw new ParseError("Use of the macro doesn't match its definition", tok);
            }
          }
        }
        var args = [];
        for (var _i6 = 0; _i6 < numArgs; _i6++) {
          args.push(this.consumeArg(delimiters2 && delimiters2[_i6 + 1]).tokens);
        }
        return args;
      }
      /**
       * Increment `expansionCount` by the specified amount.
       * Throw an error if it exceeds `maxExpand`.
       */
      countExpansion(amount) {
        this.expansionCount += amount;
        if (this.expansionCount > this.settings.maxExpand) {
          throw new ParseError("Too many expansions: infinite loop or need to increase maxExpand setting");
        }
      }
      /**
       * Expand the next token only once if possible.
       *
       * If the token is expanded, the resulting tokens will be pushed onto
       * the stack in reverse order, and the number of such tokens will be
       * returned.  This number might be zero or positive.
       *
       * If not, the return value is `false`, and the next token remains at the
       * top of the stack.
       *
       * In either case, the next token will be on the top of the stack,
       * or the stack will be empty (in case of empty expansion
       * and no other tokens).
       *
       * Used to implement `expandAfterFuture` and `expandNextToken`.
       *
       * If expandableOnly, only expandable tokens are expanded and
       * an undefined control sequence results in an error.
       */
      expandOnce(expandableOnly) {
        var topToken = this.popToken();
        var name = topToken.text;
        var expansion = !topToken.noexpand ? this._getExpansion(name) : null;
        if (expansion == null || expandableOnly && expansion.unexpandable) {
          if (expandableOnly && expansion == null && name[0] === "\\" && !this.isDefined(name)) {
            throw new ParseError("Undefined control sequence: " + name);
          }
          this.pushToken(topToken);
          return false;
        }
        this.countExpansion(1);
        var tokens = expansion.tokens;
        var args = this.consumeArgs(expansion.numArgs, expansion.delimiters);
        if (expansion.numArgs) {
          tokens = tokens.slice();
          for (var i2 = tokens.length - 1; i2 >= 0; --i2) {
            var tok = tokens[i2];
            if (tok.text === "#") {
              if (i2 === 0) {
                throw new ParseError("Incomplete placeholder at end of macro body", tok);
              }
              tok = tokens[--i2];
              if (tok.text === "#") {
                tokens.splice(i2 + 1, 1);
              } else if (/^[1-9]$/.test(tok.text)) {
                tokens.splice(i2, 2, ...args[+tok.text - 1]);
              } else {
                throw new ParseError("Not a valid argument number", tok);
              }
            }
          }
        }
        this.pushTokens(tokens);
        return tokens.length;
      }
      /**
       * Expand the next token only once (if possible), and return the resulting
       * top token on the stack (without removing anything from the stack).
       * Similar in behavior to TeX's `\expandafter\futurelet`.
       * Equivalent to expandOnce() followed by future().
       */
      expandAfterFuture() {
        this.expandOnce();
        return this.future();
      }
      /**
       * Recursively expand first token, then return first non-expandable token.
       */
      expandNextToken() {
        for (; ; ) {
          if (this.expandOnce() === false) {
            var token = this.stack.pop();
            if (token.treatAsRelax) {
              token.text = "\\relax";
            }
            return token;
          }
        }
      }
      /**
       * Fully expand the given macro name and return the resulting list of
       * tokens, or return `undefined` if no such macro is defined.
       */
      expandMacro(name) {
        return this.macros.has(name) ? this.expandTokens([new Token(name)]) : void 0;
      }
      /**
       * Fully expand the given token stream and return the resulting list of
       * tokens.  Note that the input tokens are in reverse order, but the
       * output tokens are in forward order.
       */
      expandTokens(tokens) {
        var output = [];
        var oldStackLength = this.stack.length;
        this.pushTokens(tokens);
        while (this.stack.length > oldStackLength) {
          if (this.expandOnce(true) === false) {
            var token = this.stack.pop();
            if (token.treatAsRelax) {
              token.noexpand = false;
              token.treatAsRelax = false;
            }
            output.push(token);
          }
        }
        this.countExpansion(output.length);
        return output;
      }
      /**
       * Fully expand the given macro name and return the result as a string,
       * or return `undefined` if no such macro is defined.
       */
      expandMacroAsText(name) {
        var tokens = this.expandMacro(name);
        if (tokens) {
          return tokens.map((token) => token.text).join("");
        } else {
          return tokens;
        }
      }
      /**
       * Returns the expanded macro as a reversed array of tokens and a macro
       * argument count.  Or returns `null` if no such macro.
       */
      _getExpansion(name) {
        var definition = this.macros.get(name);
        if (definition == null) {
          return definition;
        }
        if (name.length === 1) {
          var catcode = this.lexer.catcodes[name];
          if (catcode != null && catcode !== 13) {
            return;
          }
        }
        var expansion = typeof definition === "function" ? definition(this) : definition;
        if (typeof expansion === "string") {
          var numArgs = 0;
          if (expansion.includes("#")) {
            var stripped = expansion.replace(/##/g, "");
            while (stripped.includes("#" + (numArgs + 1))) {
              ++numArgs;
            }
          }
          var bodyLexer = new Lexer(expansion, this.settings);
          var tokens = [];
          var tok = bodyLexer.lex();
          while (tok.text !== "EOF") {
            tokens.push(tok);
            tok = bodyLexer.lex();
          }
          tokens.reverse();
          var expanded = {
            tokens,
            numArgs
          };
          return expanded;
        }
        return expansion;
      }
      /**
       * Determine whether a command is currently "defined" (has some
       * functionality), meaning that it's a macro (in the current group),
       * a function, a symbol, or one of the special commands listed in
       * `implicitCommands`.
       */
      isDefined(name) {
        return this.macros.has(name) || functions.hasOwnProperty(name) || symbols.math.hasOwnProperty(name) || symbols.text.hasOwnProperty(name) || implicitCommands.hasOwnProperty(name);
      }
      /**
       * Determine whether a command is expandable.
       */
      isExpandable(name) {
        var macro = this.macros.get(name);
        return macro != null ? typeof macro === "string" || typeof macro === "function" || !macro.unexpandable : functions.hasOwnProperty(name) && !functions[name].primitive;
      }
    };
    unicodeSubRegEx = /^[₊₋₌₍₎₀₁₂₃₄₅₆₇₈₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵦᵧᵨᵩᵪ]/;
    uSubsAndSups = Object.freeze({
      "\u208A": "+",
      "\u208B": "-",
      "\u208C": "=",
      "\u208D": "(",
      "\u208E": ")",
      "\u2080": "0",
      "\u2081": "1",
      "\u2082": "2",
      "\u2083": "3",
      "\u2084": "4",
      "\u2085": "5",
      "\u2086": "6",
      "\u2087": "7",
      "\u2088": "8",
      "\u2089": "9",
      "\u2090": "a",
      "\u2091": "e",
      "\u2095": "h",
      "\u1D62": "i",
      "\u2C7C": "j",
      "\u2096": "k",
      "\u2097": "l",
      "\u2098": "m",
      "\u2099": "n",
      "\u2092": "o",
      "\u209A": "p",
      "\u1D63": "r",
      "\u209B": "s",
      "\u209C": "t",
      "\u1D64": "u",
      "\u1D65": "v",
      "\u2093": "x",
      "\u1D66": "\u03B2",
      "\u1D67": "\u03B3",
      "\u1D68": "\u03C1",
      "\u1D69": "\u03D5",
      "\u1D6A": "\u03C7",
      "\u207A": "+",
      "\u207B": "-",
      "\u207C": "=",
      "\u207D": "(",
      "\u207E": ")",
      "\u2070": "0",
      "\xB9": "1",
      "\xB2": "2",
      "\xB3": "3",
      "\u2074": "4",
      "\u2075": "5",
      "\u2076": "6",
      "\u2077": "7",
      "\u2078": "8",
      "\u2079": "9",
      "\u1D2C": "A",
      "\u1D2E": "B",
      "\u1D30": "D",
      "\u1D31": "E",
      "\u1D33": "G",
      "\u1D34": "H",
      "\u1D35": "I",
      "\u1D36": "J",
      "\u1D37": "K",
      "\u1D38": "L",
      "\u1D39": "M",
      "\u1D3A": "N",
      "\u1D3C": "O",
      "\u1D3E": "P",
      "\u1D3F": "R",
      "\u1D40": "T",
      "\u1D41": "U",
      "\u2C7D": "V",
      "\u1D42": "W",
      "\u1D43": "a",
      "\u1D47": "b",
      "\u1D9C": "c",
      "\u1D48": "d",
      "\u1D49": "e",
      "\u1DA0": "f",
      "\u1D4D": "g",
      "\u02B0": "h",
      "\u2071": "i",
      "\u02B2": "j",
      "\u1D4F": "k",
      "\u02E1": "l",
      "\u1D50": "m",
      "\u207F": "n",
      "\u1D52": "o",
      "\u1D56": "p",
      "\u02B3": "r",
      "\u02E2": "s",
      "\u1D57": "t",
      "\u1D58": "u",
      "\u1D5B": "v",
      "\u02B7": "w",
      "\u02E3": "x",
      "\u02B8": "y",
      "\u1DBB": "z",
      "\u1D5D": "\u03B2",
      "\u1D5E": "\u03B3",
      "\u1D5F": "\u03B4",
      "\u1D60": "\u03D5",
      "\u1D61": "\u03C7",
      "\u1DBF": "\u03B8"
    });
    unicodeAccents = {
      "\u0301": {
        "text": "\\'",
        "math": "\\acute"
      },
      "\u0300": {
        "text": "\\`",
        "math": "\\grave"
      },
      "\u0308": {
        "text": '\\"',
        "math": "\\ddot"
      },
      "\u0303": {
        "text": "\\~",
        "math": "\\tilde"
      },
      "\u0304": {
        "text": "\\=",
        "math": "\\bar"
      },
      "\u0306": {
        "text": "\\u",
        "math": "\\breve"
      },
      "\u030C": {
        "text": "\\v",
        "math": "\\check"
      },
      "\u0302": {
        "text": "\\^",
        "math": "\\hat"
      },
      "\u0307": {
        "text": "\\.",
        "math": "\\dot"
      },
      "\u030A": {
        "text": "\\r",
        "math": "\\mathring"
      },
      "\u030B": {
        "text": "\\H"
      },
      "\u0327": {
        "text": "\\c"
      }
    };
    unicodeSymbols = {
      "\xE1": "a\u0301",
      "\xE0": "a\u0300",
      "\xE4": "a\u0308",
      "\u01DF": "a\u0308\u0304",
      "\xE3": "a\u0303",
      "\u0101": "a\u0304",
      "\u0103": "a\u0306",
      "\u1EAF": "a\u0306\u0301",
      "\u1EB1": "a\u0306\u0300",
      "\u1EB5": "a\u0306\u0303",
      "\u01CE": "a\u030C",
      "\xE2": "a\u0302",
      "\u1EA5": "a\u0302\u0301",
      "\u1EA7": "a\u0302\u0300",
      "\u1EAB": "a\u0302\u0303",
      "\u0227": "a\u0307",
      "\u01E1": "a\u0307\u0304",
      "\xE5": "a\u030A",
      "\u01FB": "a\u030A\u0301",
      "\u1E03": "b\u0307",
      "\u0107": "c\u0301",
      "\u1E09": "c\u0327\u0301",
      "\u010D": "c\u030C",
      "\u0109": "c\u0302",
      "\u010B": "c\u0307",
      "\xE7": "c\u0327",
      "\u010F": "d\u030C",
      "\u1E0B": "d\u0307",
      "\u1E11": "d\u0327",
      "\xE9": "e\u0301",
      "\xE8": "e\u0300",
      "\xEB": "e\u0308",
      "\u1EBD": "e\u0303",
      "\u0113": "e\u0304",
      "\u1E17": "e\u0304\u0301",
      "\u1E15": "e\u0304\u0300",
      "\u0115": "e\u0306",
      "\u1E1D": "e\u0327\u0306",
      "\u011B": "e\u030C",
      "\xEA": "e\u0302",
      "\u1EBF": "e\u0302\u0301",
      "\u1EC1": "e\u0302\u0300",
      "\u1EC5": "e\u0302\u0303",
      "\u0117": "e\u0307",
      "\u0229": "e\u0327",
      "\u1E1F": "f\u0307",
      "\u01F5": "g\u0301",
      "\u1E21": "g\u0304",
      "\u011F": "g\u0306",
      "\u01E7": "g\u030C",
      "\u011D": "g\u0302",
      "\u0121": "g\u0307",
      "\u0123": "g\u0327",
      "\u1E27": "h\u0308",
      "\u021F": "h\u030C",
      "\u0125": "h\u0302",
      "\u1E23": "h\u0307",
      "\u1E29": "h\u0327",
      "\xED": "i\u0301",
      "\xEC": "i\u0300",
      "\xEF": "i\u0308",
      "\u1E2F": "i\u0308\u0301",
      "\u0129": "i\u0303",
      "\u012B": "i\u0304",
      "\u012D": "i\u0306",
      "\u01D0": "i\u030C",
      "\xEE": "i\u0302",
      "\u01F0": "j\u030C",
      "\u0135": "j\u0302",
      "\u1E31": "k\u0301",
      "\u01E9": "k\u030C",
      "\u0137": "k\u0327",
      "\u013A": "l\u0301",
      "\u013E": "l\u030C",
      "\u013C": "l\u0327",
      "\u1E3F": "m\u0301",
      "\u1E41": "m\u0307",
      "\u0144": "n\u0301",
      "\u01F9": "n\u0300",
      "\xF1": "n\u0303",
      "\u0148": "n\u030C",
      "\u1E45": "n\u0307",
      "\u0146": "n\u0327",
      "\xF3": "o\u0301",
      "\xF2": "o\u0300",
      "\xF6": "o\u0308",
      "\u022B": "o\u0308\u0304",
      "\xF5": "o\u0303",
      "\u1E4D": "o\u0303\u0301",
      "\u1E4F": "o\u0303\u0308",
      "\u022D": "o\u0303\u0304",
      "\u014D": "o\u0304",
      "\u1E53": "o\u0304\u0301",
      "\u1E51": "o\u0304\u0300",
      "\u014F": "o\u0306",
      "\u01D2": "o\u030C",
      "\xF4": "o\u0302",
      "\u1ED1": "o\u0302\u0301",
      "\u1ED3": "o\u0302\u0300",
      "\u1ED7": "o\u0302\u0303",
      "\u022F": "o\u0307",
      "\u0231": "o\u0307\u0304",
      "\u0151": "o\u030B",
      "\u1E55": "p\u0301",
      "\u1E57": "p\u0307",
      "\u0155": "r\u0301",
      "\u0159": "r\u030C",
      "\u1E59": "r\u0307",
      "\u0157": "r\u0327",
      "\u015B": "s\u0301",
      "\u1E65": "s\u0301\u0307",
      "\u0161": "s\u030C",
      "\u1E67": "s\u030C\u0307",
      "\u015D": "s\u0302",
      "\u1E61": "s\u0307",
      "\u015F": "s\u0327",
      "\u1E97": "t\u0308",
      "\u0165": "t\u030C",
      "\u1E6B": "t\u0307",
      "\u0163": "t\u0327",
      "\xFA": "u\u0301",
      "\xF9": "u\u0300",
      "\xFC": "u\u0308",
      "\u01D8": "u\u0308\u0301",
      "\u01DC": "u\u0308\u0300",
      "\u01D6": "u\u0308\u0304",
      "\u01DA": "u\u0308\u030C",
      "\u0169": "u\u0303",
      "\u1E79": "u\u0303\u0301",
      "\u016B": "u\u0304",
      "\u1E7B": "u\u0304\u0308",
      "\u016D": "u\u0306",
      "\u01D4": "u\u030C",
      "\xFB": "u\u0302",
      "\u016F": "u\u030A",
      "\u0171": "u\u030B",
      "\u1E7D": "v\u0303",
      "\u1E83": "w\u0301",
      "\u1E81": "w\u0300",
      "\u1E85": "w\u0308",
      "\u0175": "w\u0302",
      "\u1E87": "w\u0307",
      "\u1E98": "w\u030A",
      "\u1E8D": "x\u0308",
      "\u1E8B": "x\u0307",
      "\xFD": "y\u0301",
      "\u1EF3": "y\u0300",
      "\xFF": "y\u0308",
      "\u1EF9": "y\u0303",
      "\u0233": "y\u0304",
      "\u0177": "y\u0302",
      "\u1E8F": "y\u0307",
      "\u1E99": "y\u030A",
      "\u017A": "z\u0301",
      "\u017E": "z\u030C",
      "\u1E91": "z\u0302",
      "\u017C": "z\u0307",
      "\xC1": "A\u0301",
      "\xC0": "A\u0300",
      "\xC4": "A\u0308",
      "\u01DE": "A\u0308\u0304",
      "\xC3": "A\u0303",
      "\u0100": "A\u0304",
      "\u0102": "A\u0306",
      "\u1EAE": "A\u0306\u0301",
      "\u1EB0": "A\u0306\u0300",
      "\u1EB4": "A\u0306\u0303",
      "\u01CD": "A\u030C",
      "\xC2": "A\u0302",
      "\u1EA4": "A\u0302\u0301",
      "\u1EA6": "A\u0302\u0300",
      "\u1EAA": "A\u0302\u0303",
      "\u0226": "A\u0307",
      "\u01E0": "A\u0307\u0304",
      "\xC5": "A\u030A",
      "\u01FA": "A\u030A\u0301",
      "\u1E02": "B\u0307",
      "\u0106": "C\u0301",
      "\u1E08": "C\u0327\u0301",
      "\u010C": "C\u030C",
      "\u0108": "C\u0302",
      "\u010A": "C\u0307",
      "\xC7": "C\u0327",
      "\u010E": "D\u030C",
      "\u1E0A": "D\u0307",
      "\u1E10": "D\u0327",
      "\xC9": "E\u0301",
      "\xC8": "E\u0300",
      "\xCB": "E\u0308",
      "\u1EBC": "E\u0303",
      "\u0112": "E\u0304",
      "\u1E16": "E\u0304\u0301",
      "\u1E14": "E\u0304\u0300",
      "\u0114": "E\u0306",
      "\u1E1C": "E\u0327\u0306",
      "\u011A": "E\u030C",
      "\xCA": "E\u0302",
      "\u1EBE": "E\u0302\u0301",
      "\u1EC0": "E\u0302\u0300",
      "\u1EC4": "E\u0302\u0303",
      "\u0116": "E\u0307",
      "\u0228": "E\u0327",
      "\u1E1E": "F\u0307",
      "\u01F4": "G\u0301",
      "\u1E20": "G\u0304",
      "\u011E": "G\u0306",
      "\u01E6": "G\u030C",
      "\u011C": "G\u0302",
      "\u0120": "G\u0307",
      "\u0122": "G\u0327",
      "\u1E26": "H\u0308",
      "\u021E": "H\u030C",
      "\u0124": "H\u0302",
      "\u1E22": "H\u0307",
      "\u1E28": "H\u0327",
      "\xCD": "I\u0301",
      "\xCC": "I\u0300",
      "\xCF": "I\u0308",
      "\u1E2E": "I\u0308\u0301",
      "\u0128": "I\u0303",
      "\u012A": "I\u0304",
      "\u012C": "I\u0306",
      "\u01CF": "I\u030C",
      "\xCE": "I\u0302",
      "\u0130": "I\u0307",
      "\u0134": "J\u0302",
      "\u1E30": "K\u0301",
      "\u01E8": "K\u030C",
      "\u0136": "K\u0327",
      "\u0139": "L\u0301",
      "\u013D": "L\u030C",
      "\u013B": "L\u0327",
      "\u1E3E": "M\u0301",
      "\u1E40": "M\u0307",
      "\u0143": "N\u0301",
      "\u01F8": "N\u0300",
      "\xD1": "N\u0303",
      "\u0147": "N\u030C",
      "\u1E44": "N\u0307",
      "\u0145": "N\u0327",
      "\xD3": "O\u0301",
      "\xD2": "O\u0300",
      "\xD6": "O\u0308",
      "\u022A": "O\u0308\u0304",
      "\xD5": "O\u0303",
      "\u1E4C": "O\u0303\u0301",
      "\u1E4E": "O\u0303\u0308",
      "\u022C": "O\u0303\u0304",
      "\u014C": "O\u0304",
      "\u1E52": "O\u0304\u0301",
      "\u1E50": "O\u0304\u0300",
      "\u014E": "O\u0306",
      "\u01D1": "O\u030C",
      "\xD4": "O\u0302",
      "\u1ED0": "O\u0302\u0301",
      "\u1ED2": "O\u0302\u0300",
      "\u1ED6": "O\u0302\u0303",
      "\u022E": "O\u0307",
      "\u0230": "O\u0307\u0304",
      "\u0150": "O\u030B",
      "\u1E54": "P\u0301",
      "\u1E56": "P\u0307",
      "\u0154": "R\u0301",
      "\u0158": "R\u030C",
      "\u1E58": "R\u0307",
      "\u0156": "R\u0327",
      "\u015A": "S\u0301",
      "\u1E64": "S\u0301\u0307",
      "\u0160": "S\u030C",
      "\u1E66": "S\u030C\u0307",
      "\u015C": "S\u0302",
      "\u1E60": "S\u0307",
      "\u015E": "S\u0327",
      "\u0164": "T\u030C",
      "\u1E6A": "T\u0307",
      "\u0162": "T\u0327",
      "\xDA": "U\u0301",
      "\xD9": "U\u0300",
      "\xDC": "U\u0308",
      "\u01D7": "U\u0308\u0301",
      "\u01DB": "U\u0308\u0300",
      "\u01D5": "U\u0308\u0304",
      "\u01D9": "U\u0308\u030C",
      "\u0168": "U\u0303",
      "\u1E78": "U\u0303\u0301",
      "\u016A": "U\u0304",
      "\u1E7A": "U\u0304\u0308",
      "\u016C": "U\u0306",
      "\u01D3": "U\u030C",
      "\xDB": "U\u0302",
      "\u016E": "U\u030A",
      "\u0170": "U\u030B",
      "\u1E7C": "V\u0303",
      "\u1E82": "W\u0301",
      "\u1E80": "W\u0300",
      "\u1E84": "W\u0308",
      "\u0174": "W\u0302",
      "\u1E86": "W\u0307",
      "\u1E8C": "X\u0308",
      "\u1E8A": "X\u0307",
      "\xDD": "Y\u0301",
      "\u1EF2": "Y\u0300",
      "\u0178": "Y\u0308",
      "\u1EF8": "Y\u0303",
      "\u0232": "Y\u0304",
      "\u0176": "Y\u0302",
      "\u1E8E": "Y\u0307",
      "\u0179": "Z\u0301",
      "\u017D": "Z\u030C",
      "\u1E90": "Z\u0302",
      "\u017B": "Z\u0307",
      "\u03AC": "\u03B1\u0301",
      "\u1F70": "\u03B1\u0300",
      "\u1FB1": "\u03B1\u0304",
      "\u1FB0": "\u03B1\u0306",
      "\u03AD": "\u03B5\u0301",
      "\u1F72": "\u03B5\u0300",
      "\u03AE": "\u03B7\u0301",
      "\u1F74": "\u03B7\u0300",
      "\u03AF": "\u03B9\u0301",
      "\u1F76": "\u03B9\u0300",
      "\u03CA": "\u03B9\u0308",
      "\u0390": "\u03B9\u0308\u0301",
      "\u1FD2": "\u03B9\u0308\u0300",
      "\u1FD1": "\u03B9\u0304",
      "\u1FD0": "\u03B9\u0306",
      "\u03CC": "\u03BF\u0301",
      "\u1F78": "\u03BF\u0300",
      "\u03CD": "\u03C5\u0301",
      "\u1F7A": "\u03C5\u0300",
      "\u03CB": "\u03C5\u0308",
      "\u03B0": "\u03C5\u0308\u0301",
      "\u1FE2": "\u03C5\u0308\u0300",
      "\u1FE1": "\u03C5\u0304",
      "\u1FE0": "\u03C5\u0306",
      "\u03CE": "\u03C9\u0301",
      "\u1F7C": "\u03C9\u0300",
      "\u038E": "\u03A5\u0301",
      "\u1FEA": "\u03A5\u0300",
      "\u03AB": "\u03A5\u0308",
      "\u1FE9": "\u03A5\u0304",
      "\u1FE8": "\u03A5\u0306",
      "\u038F": "\u03A9\u0301",
      "\u1FFA": "\u03A9\u0300"
    };
    Parser = class _Parser {
      constructor(input, settings2) {
        this.mode = void 0;
        this.gullet = void 0;
        this.settings = void 0;
        this.leftrightDepth = void 0;
        this.nextToken = void 0;
        this.mode = "math";
        this.gullet = new MacroExpander(input, settings2, this.mode);
        this.settings = settings2;
        this.leftrightDepth = 0;
        this.nextToken = null;
      }
      /**
       * Checks a result to make sure it has the right type, and throws an
       * appropriate error otherwise.
       */
      expect(text2, consume) {
        if (consume === void 0) {
          consume = true;
        }
        if (this.fetch().text !== text2) {
          throw new ParseError("Expected '" + text2 + "', got '" + this.fetch().text + "'", this.fetch());
        }
        if (consume) {
          this.consume();
        }
      }
      /**
       * Discards the current lookahead token, considering it consumed.
       */
      consume() {
        this.nextToken = null;
      }
      /**
       * Return the current lookahead token, or if there isn't one (at the
       * beginning, or if the previous lookahead token was consume()d),
       * fetch the next token as the new lookahead token and return it.
       */
      fetch() {
        if (this.nextToken == null) {
          this.nextToken = this.gullet.expandNextToken();
        }
        return this.nextToken;
      }
      /**
       * Switches between "text" and "math" modes.
       */
      switchMode(newMode) {
        this.mode = newMode;
        this.gullet.switchMode(newMode);
      }
      /**
       * Main parsing function, which parses an entire input.
       */
      parse() {
        if (!this.settings.globalGroup) {
          this.gullet.beginGroup();
        }
        if (this.settings.colorIsTextColor) {
          this.gullet.macros.set("\\color", "\\textcolor");
        }
        try {
          var parse = this.parseExpression(false);
          this.expect("EOF");
          if (!this.settings.globalGroup) {
            this.gullet.endGroup();
          }
          return parse;
        } finally {
          this.gullet.endGroups();
        }
      }
      /**
       * Fully parse a separate sequence of tokens as a separate job.
       * Tokens should be specified in reverse order, as in a MacroDefinition.
       */
      subparse(tokens) {
        var oldToken = this.nextToken;
        this.consume();
        this.gullet.pushToken(new Token("}"));
        this.gullet.pushTokens(tokens);
        var parse = this.parseExpression(false);
        this.expect("}");
        this.nextToken = oldToken;
        return parse;
      }
      /**
       * Parses an "expression", which is a list of atoms.
       *
       * `breakOnInfix`: Should the parsing stop when we hit infix nodes? This
       *                 happens when functions have higher precedence than infix
       *                 nodes in implicit parses.
       *
       * `breakOnTokenText`: The text of the token that the expression should end
       *                     with, or `null` if something else should end the
       *                     expression.
       */
      parseExpression(breakOnInfix, breakOnTokenText) {
        var body = [];
        while (true) {
          if (this.mode === "math") {
            this.consumeSpaces();
          }
          var lex = this.fetch();
          if (_Parser.endOfExpression.has(lex.text)) {
            break;
          }
          if (breakOnTokenText && lex.text === breakOnTokenText) {
            break;
          }
          if (breakOnInfix && functions[lex.text] && functions[lex.text].infix) {
            break;
          }
          var atom = this.parseAtom(breakOnTokenText);
          if (!atom) {
            break;
          } else if (atom.type === "internal") {
            continue;
          }
          body.push(atom);
        }
        if (this.mode === "text") {
          this.formLigatures(body);
        }
        return this.handleInfixNodes(body);
      }
      /**
       * Rewrites infix operators such as \over with corresponding commands such
       * as \frac.
       *
       * There can only be one infix operator per group.  If there's more than one
       * then the expression is ambiguous.  This can be resolved by adding {}.
       */
      handleInfixNodes(body) {
        var overIndex = -1;
        var funcName;
        for (var i2 = 0; i2 < body.length; i2++) {
          var node2 = body[i2];
          if (node2.type === "infix") {
            if (overIndex !== -1) {
              throw new ParseError("only one infix operator per group", node2.token);
            }
            overIndex = i2;
            funcName = node2.replaceWith;
          }
        }
        if (overIndex !== -1 && funcName) {
          var numerNode;
          var denomNode;
          var numerBody = body.slice(0, overIndex);
          var denomBody = body.slice(overIndex + 1);
          if (numerBody.length === 1 && numerBody[0].type === "ordgroup") {
            numerNode = numerBody[0];
          } else {
            numerNode = {
              type: "ordgroup",
              mode: this.mode,
              body: numerBody
            };
          }
          if (denomBody.length === 1 && denomBody[0].type === "ordgroup") {
            denomNode = denomBody[0];
          } else {
            denomNode = {
              type: "ordgroup",
              mode: this.mode,
              body: denomBody
            };
          }
          var _node;
          if (funcName === "\\\\abovefrac") {
            _node = this.callFunction(funcName, [numerNode, body[overIndex], denomNode], []);
          } else {
            _node = this.callFunction(funcName, [numerNode, denomNode], []);
          }
          return [_node];
        } else {
          return body;
        }
      }
      /**
       * Handle a subscript or superscript with nice errors.
       */
      handleSupSubscript(name) {
        var symbolToken = this.fetch();
        var symbol = symbolToken.text;
        this.consume();
        this.consumeSpaces();
        var group;
        do {
          var _group;
          group = this.parseGroup(name);
        } while (((_group = group) == null ? void 0 : _group.type) === "internal");
        if (!group) {
          throw new ParseError("Expected group after '" + symbol + "'", symbolToken);
        }
        return group;
      }
      /**
       * Converts the textual input of an unsupported command into a text node
       * contained within a color node whose color is determined by errorColor
       */
      formatUnsupportedCmd(text2) {
        var textordArray = [];
        for (var i2 = 0; i2 < text2.length; i2++) {
          textordArray.push({
            type: "textord",
            mode: "text",
            text: text2[i2]
          });
        }
        var textNode = {
          type: "text",
          mode: this.mode,
          body: textordArray
        };
        var colorNode = {
          type: "color",
          mode: this.mode,
          color: this.settings.errorColor,
          body: [textNode]
        };
        return colorNode;
      }
      /**
       * Parses a group with optional super/subscripts.
       */
      parseAtom(breakOnTokenText) {
        var base = this.parseGroup("atom", breakOnTokenText);
        if ((base == null ? void 0 : base.type) === "internal") {
          return base;
        }
        if (this.mode === "text") {
          return base;
        }
        var superscript;
        var subscript;
        while (true) {
          this.consumeSpaces();
          var lex = this.fetch();
          if (lex.text === "\\limits" || lex.text === "\\nolimits") {
            if (base && base.type === "op") {
              var limits = lex.text === "\\limits";
              base.limits = limits;
              base.alwaysHandleSupSub = true;
            } else if (base && base.type === "operatorname") {
              if (base.alwaysHandleSupSub) {
                base.limits = lex.text === "\\limits";
              }
            } else {
              throw new ParseError("Limit controls must follow a math operator", lex);
            }
            this.consume();
          } else if (lex.text === "^") {
            if (superscript) {
              throw new ParseError("Double superscript", lex);
            }
            superscript = this.handleSupSubscript("superscript");
          } else if (lex.text === "_") {
            if (subscript) {
              throw new ParseError("Double subscript", lex);
            }
            subscript = this.handleSupSubscript("subscript");
          } else if (lex.text === "'") {
            if (superscript) {
              throw new ParseError("Double superscript", lex);
            }
            var prime = {
              type: "textord",
              mode: this.mode,
              text: "\\prime"
            };
            var primes = [prime];
            this.consume();
            while (this.fetch().text === "'") {
              primes.push(prime);
              this.consume();
            }
            if (this.fetch().text === "^") {
              primes.push(this.handleSupSubscript("superscript"));
            }
            superscript = {
              type: "ordgroup",
              mode: this.mode,
              body: primes
            };
          } else if (uSubsAndSups[lex.text]) {
            var isSub = unicodeSubRegEx.test(lex.text);
            var subsupTokens = [];
            subsupTokens.push(new Token(uSubsAndSups[lex.text]));
            this.consume();
            while (true) {
              var token = this.fetch().text;
              if (!uSubsAndSups[token]) {
                break;
              }
              if (unicodeSubRegEx.test(token) !== isSub) {
                break;
              }
              subsupTokens.unshift(new Token(uSubsAndSups[token]));
              this.consume();
            }
            var body = this.subparse(subsupTokens);
            if (isSub) {
              subscript = {
                type: "ordgroup",
                mode: "math",
                body
              };
            } else {
              superscript = {
                type: "ordgroup",
                mode: "math",
                body
              };
            }
          } else {
            break;
          }
        }
        if (superscript || subscript) {
          return {
            type: "supsub",
            mode: this.mode,
            base,
            sup: superscript,
            sub: subscript
          };
        } else {
          return base;
        }
      }
      /**
       * Parses an entire function, including its base and all of its arguments.
       */
      parseFunction(breakOnTokenText, name) {
        var token = this.fetch();
        var func = token.text;
        var funcData = functions[func];
        if (!funcData) {
          return null;
        }
        this.consume();
        if (name && name !== "atom" && !funcData.allowedInArgument) {
          throw new ParseError("Got function '" + func + "' with no arguments" + (name ? " as " + name : ""), token);
        } else if (this.mode === "text" && !funcData.allowedInText) {
          throw new ParseError("Can't use function '" + func + "' in text mode", token);
        } else if (this.mode === "math" && funcData.allowedInMath === false) {
          throw new ParseError("Can't use function '" + func + "' in math mode", token);
        }
        var {
          args,
          optArgs
        } = this.parseArguments(func, funcData);
        return this.callFunction(func, args, optArgs, token, breakOnTokenText);
      }
      /**
       * Call a function handler with a suitable context and arguments.
       */
      callFunction(name, args, optArgs, token, breakOnTokenText) {
        var context = {
          funcName: name,
          parser: this,
          token,
          breakOnTokenText
        };
        var func = functions[name];
        if (func && func.handler) {
          return func.handler(context, args, optArgs);
        } else {
          throw new ParseError("No function handler for " + name);
        }
      }
      /**
       * Parses the arguments of a function or environment
       */
      parseArguments(func, funcData) {
        var totalArgs = funcData.numArgs + funcData.numOptionalArgs;
        if (totalArgs === 0) {
          return {
            args: [],
            optArgs: []
          };
        }
        var args = [];
        var optArgs = [];
        for (var i2 = 0; i2 < totalArgs; i2++) {
          var argType = funcData.argTypes && funcData.argTypes[i2];
          var isOptional = i2 < funcData.numOptionalArgs;
          if ("primitive" in funcData && funcData.primitive && argType == null || // \sqrt expands into primitive if optional argument doesn't exist
          funcData.type === "sqrt" && i2 === 1 && optArgs[0] == null) {
            argType = "primitive";
          }
          var arg = this.parseGroupOfType("argument to '" + func + "'", argType, isOptional);
          if (isOptional) {
            optArgs.push(arg);
          } else if (arg != null) {
            args.push(arg);
          } else {
            throw new ParseError("Null argument, please report this as a bug");
          }
        }
        return {
          args,
          optArgs
        };
      }
      /**
       * Parses a group when the mode is changing.
       */
      parseGroupOfType(name, type, optional) {
        switch (type) {
          case "color":
            return this.parseColorGroup(optional);
          case "size":
            return this.parseSizeGroup(optional);
          case "url":
            return this.parseUrlGroup(optional);
          case "math":
          case "text":
            return this.parseArgumentGroup(optional, type);
          case "hbox": {
            var group = this.parseArgumentGroup(optional, "text");
            return group != null ? {
              type: "styling",
              mode: group.mode,
              body: [group],
              style: "text",
              // simulate \textstyle
              resetFont: true
            } : null;
          }
          case "raw": {
            var token = this.parseStringGroup("raw", optional);
            return token != null ? {
              type: "raw",
              mode: "text",
              string: token.text
            } : null;
          }
          case "primitive": {
            if (optional) {
              throw new ParseError("A primitive argument cannot be optional");
            }
            var _group2 = this.parseGroup(name);
            if (_group2 == null) {
              throw new ParseError("Expected group as " + name, this.fetch());
            }
            return _group2;
          }
          case "original":
          case null:
          case void 0:
            return this.parseArgumentGroup(optional);
          default:
            throw new ParseError("Unknown group type as " + name, this.fetch());
        }
      }
      /**
       * Discard any space tokens, fetching the next non-space token.
       */
      consumeSpaces() {
        while (this.fetch().text === " ") {
          this.consume();
        }
      }
      /**
       * Parses a group, essentially returning the string formed by the
       * brace-enclosed tokens plus some position information.
       */
      parseStringGroup(modeName, optional) {
        var argToken = this.gullet.scanArgument(optional);
        if (argToken == null) {
          return null;
        }
        var str = "";
        var nextToken;
        while ((nextToken = this.fetch()).text !== "EOF") {
          str += nextToken.text;
          this.consume();
        }
        this.consume();
        argToken.text = str;
        return argToken;
      }
      /**
       * Parses a regex-delimited group: the largest sequence of tokens
       * whose concatenated strings match `regex`. Returns the string
       * formed by the tokens plus some position information.
       */
      parseRegexGroup(regex, modeName) {
        var firstToken = this.fetch();
        var lastToken = firstToken;
        var str = "";
        var nextToken;
        while ((nextToken = this.fetch()).text !== "EOF" && regex.test(str + nextToken.text)) {
          lastToken = nextToken;
          str += lastToken.text;
          this.consume();
        }
        if (str === "") {
          throw new ParseError("Invalid " + modeName + ": '" + firstToken.text + "'", firstToken);
        }
        return firstToken.range(lastToken, str);
      }
      /**
       * Parses a color description.
       */
      parseColorGroup(optional) {
        var res = this.parseStringGroup("color", optional);
        if (res == null) {
          return null;
        }
        var match = /^(#[a-f0-9]{3,4}|#[a-f0-9]{6}|#[a-f0-9]{8}|[a-f0-9]{6}|[a-z]+)$/i.exec(res.text);
        if (!match) {
          throw new ParseError("Invalid color: '" + res.text + "'", res);
        }
        var color = match[0];
        if (/^[0-9a-f]{6}$/i.test(color)) {
          color = "#" + color;
        }
        return {
          type: "color-token",
          mode: this.mode,
          color
        };
      }
      /**
       * Parses a size specification, consisting of magnitude and unit.
       */
      parseSizeGroup(optional) {
        var res;
        var isBlank = false;
        this.gullet.consumeSpaces();
        if (!optional && this.gullet.future().text !== "{") {
          res = this.parseRegexGroup(/^[-+]? *(?:$|\d+|\d+\.\d*|\.\d*) *[a-z]{0,2} *$/, "size");
        } else {
          res = this.parseStringGroup("size", optional);
        }
        if (!res) {
          return null;
        }
        if (!optional && res.text.length === 0) {
          res.text = "0pt";
          isBlank = true;
        }
        var match = /([-+]?) *(\d+(?:\.\d*)?|\.\d+) *([a-z]{2})/.exec(res.text);
        if (!match) {
          throw new ParseError("Invalid size: '" + res.text + "'", res);
        }
        var data = {
          number: +(match[1] + match[2]),
          // sign + magnitude, cast to number
          unit: match[3]
        };
        if (!validUnit(data)) {
          throw new ParseError("Invalid unit: '" + data.unit + "'", res);
        }
        return {
          type: "size",
          mode: this.mode,
          value: data,
          isBlank
        };
      }
      /**
       * Parses an URL, checking escaped letters and allowed protocols,
       * and setting the catcode of % as an active character (as in \hyperref).
       */
      parseUrlGroup(optional) {
        this.gullet.lexer.setCatcode("%", 13);
        this.gullet.lexer.setCatcode("~", 12);
        var res = this.parseStringGroup("url", optional);
        this.gullet.lexer.setCatcode("%", 14);
        this.gullet.lexer.setCatcode("~", 13);
        if (res == null) {
          return null;
        }
        var url = res.text.replace(/\\([#$%&~_^{}])/g, "$1");
        return {
          type: "url",
          mode: this.mode,
          url
        };
      }
      /**
       * Parses an argument with the mode specified.
       */
      parseArgumentGroup(optional, mode) {
        var argToken = this.gullet.scanArgument(optional);
        if (argToken == null) {
          return null;
        }
        var outerMode = this.mode;
        if (mode) {
          this.switchMode(mode);
        }
        this.gullet.beginGroup();
        var expression = this.parseExpression(false, "EOF");
        this.expect("EOF");
        this.gullet.endGroup();
        var result = {
          type: "ordgroup",
          mode: this.mode,
          loc: argToken.loc,
          body: expression
        };
        if (mode) {
          this.switchMode(outerMode);
        }
        return result;
      }
      /**
       * Parses an ordinary group, which is either a single nucleus (like "x")
       * or an expression in braces (like "{x+y}") or an implicit group, a group
       * that starts at the current position, and ends right before a higher explicit
       * group ends, or at EOF.
       */
      parseGroup(name, breakOnTokenText) {
        var firstToken = this.fetch();
        var text2 = firstToken.text;
        var result;
        if (text2 === "{" || text2 === "\\begingroup") {
          this.consume();
          var groupEnd = text2 === "{" ? "}" : "\\endgroup";
          this.gullet.beginGroup();
          var expression = this.parseExpression(false, groupEnd);
          var lastToken = this.fetch();
          this.expect(groupEnd);
          this.gullet.endGroup();
          result = {
            type: "ordgroup",
            mode: this.mode,
            loc: SourceLocation.range(firstToken, lastToken),
            body: expression,
            // A group formed by \begingroup...\endgroup is a semi-simple group
            // which doesn't affect spacing in math mode, i.e., is transparent.
            // https://tex.stackexchange.com/questions/1930/when-should-one-
            // use-begingroup-instead-of-bgroup
            semisimple: text2 === "\\begingroup" || void 0
          };
        } else {
          result = this.parseFunction(breakOnTokenText, name) || this.parseSymbol();
          if (result == null && text2[0] === "\\" && !implicitCommands.hasOwnProperty(text2)) {
            if (this.settings.throwOnError) {
              throw new ParseError("Undefined control sequence: " + text2, firstToken);
            }
            result = this.formatUnsupportedCmd(text2);
            this.consume();
          }
        }
        return result;
      }
      /**
       * Form ligature-like combinations of characters for text mode.
       * This includes inputs like "--", "---", "``" and "''".
       * The result will simply replace multiple textord nodes with a single
       * character in each value by a single textord node having multiple
       * characters in its value.  The representation is still ASCII source.
       * The group will be modified in place.
       */
      formLigatures(group) {
        var n = group.length - 1;
        for (var i2 = 0; i2 < n; ++i2) {
          var a = group[i2];
          if (a.type !== "textord") {
            continue;
          }
          var v2 = a.text;
          var next = group[i2 + 1];
          if (!next || next.type !== "textord") {
            continue;
          }
          if (v2 === "-" && next.text === "-") {
            var afterNext = group[i2 + 2];
            if (i2 + 1 < n && afterNext && afterNext.type === "textord" && afterNext.text === "-") {
              group.splice(i2, 3, {
                type: "textord",
                mode: "text",
                loc: SourceLocation.range(a, afterNext),
                text: "---"
              });
              n -= 2;
            } else {
              group.splice(i2, 2, {
                type: "textord",
                mode: "text",
                loc: SourceLocation.range(a, next),
                text: "--"
              });
              n -= 1;
            }
          }
          if ((v2 === "'" || v2 === "`") && next.text === v2) {
            group.splice(i2, 2, {
              type: "textord",
              mode: "text",
              loc: SourceLocation.range(a, next),
              text: v2 + v2
            });
            n -= 1;
          }
        }
      }
      /**
       * Parse a single symbol out of the string. Here, we handle single character
       * symbols and special functions like \verb.
       */
      parseSymbol() {
        var nucleus = this.fetch();
        var text2 = nucleus.text;
        if (/^\\verb[^a-zA-Z]/.test(text2)) {
          this.consume();
          var arg = text2.slice(5);
          var star = arg.charAt(0) === "*";
          if (star) {
            arg = arg.slice(1);
          }
          if (arg.length < 2 || arg.charAt(0) !== arg.slice(-1)) {
            throw new ParseError("\\verb assertion failed --\n                    please report what input caused this bug");
          }
          arg = arg.slice(1, -1);
          return {
            type: "verb",
            mode: "text",
            body: arg,
            star
          };
        }
        if (unicodeSymbols.hasOwnProperty(text2[0]) && !symbols[this.mode][text2[0]]) {
          if (this.settings.strict && this.mode === "math") {
            this.settings.reportNonstrict("unicodeTextInMathMode", 'Accented Unicode text character "' + text2[0] + '" used in math mode', nucleus);
          }
          text2 = unicodeSymbols[text2[0]] + text2.slice(1);
        }
        var match = combiningDiacriticalMarksEndRegex.exec(text2);
        if (match) {
          text2 = text2.substring(0, match.index);
          if (text2 === "i") {
            text2 = "\u0131";
          } else if (text2 === "j") {
            text2 = "\u0237";
          }
        }
        var symbol;
        if (symbols[this.mode][text2]) {
          if (this.settings.strict && this.mode === "math" && extraLatin.includes(text2)) {
            this.settings.reportNonstrict("unicodeTextInMathMode", 'Latin-1/Unicode text character "' + text2[0] + '" used in math mode', nucleus);
          }
          var group = symbols[this.mode][text2].group;
          var loc = SourceLocation.range(nucleus);
          var s;
          if (isAtom(group)) {
            s = {
              type: "atom",
              mode: this.mode,
              family: group,
              loc,
              text: text2
            };
          } else {
            s = {
              type: group,
              mode: this.mode,
              loc,
              text: text2
            };
          }
          symbol = s;
        } else if (text2.charCodeAt(0) >= 128) {
          if (this.settings.strict) {
            if (!supportedCodepoint(text2.charCodeAt(0))) {
              this.settings.reportNonstrict("unknownSymbol", 'Unrecognized Unicode character "' + text2[0] + '"' + (" (" + text2.charCodeAt(0) + ")"), nucleus);
            } else if (this.mode === "math") {
              this.settings.reportNonstrict("unicodeTextInMathMode", 'Unicode text character "' + text2[0] + '" used in math mode', nucleus);
            }
          }
          symbol = {
            type: "textord",
            mode: "text",
            loc: SourceLocation.range(nucleus),
            text: text2
          };
        } else {
          return null;
        }
        this.consume();
        if (match) {
          for (var i2 = 0; i2 < match[0].length; i2++) {
            var accent2 = match[0][i2];
            if (!unicodeAccents[accent2]) {
              throw new ParseError("Unknown accent ' " + accent2 + "'", nucleus);
            }
            var command = unicodeAccents[accent2][this.mode] || unicodeAccents[accent2].text;
            if (!command) {
              throw new ParseError("Accent " + accent2 + " unsupported in " + this.mode + " mode", nucleus);
            }
            symbol = {
              type: "accent",
              mode: this.mode,
              loc: SourceLocation.range(nucleus),
              label: command,
              isStretchy: false,
              isShifty: true,
              base: symbol
            };
          }
        }
        return symbol;
      }
    };
    Parser.endOfExpression = /* @__PURE__ */ new Set(["}", "\\endgroup", "\\end", "\\right", "&"]);
    parseTree = function parseTree2(toParse, settings2) {
      if (!(typeof toParse === "string" || toParse instanceof String)) {
        throw new TypeError("KaTeX can only parse string typed expression");
      }
      var parser = new Parser(toParse, settings2);
      delete parser.gullet.macros.current["\\df@tag"];
      var tree = parser.parse();
      delete parser.gullet.macros.current["\\current@color"];
      delete parser.gullet.macros.current["\\color"];
      if (parser.gullet.macros.get("\\df@tag")) {
        if (!settings2.displayMode) {
          throw new ParseError("\\tag works only in display equations");
        }
        tree = [{
          type: "tag",
          mode: "text",
          body: tree,
          tag: parser.subparse([new Token("\\df@tag")])
        }];
      }
      return tree;
    };
    render = function render2(expression, baseNode, options) {
      baseNode.textContent = "";
      var node2 = renderToDomTree(expression, options).toNode();
      baseNode.appendChild(node2);
    };
    if (typeof document !== "undefined") {
      if (document.compatMode !== "CSS1Compat") {
        typeof console !== "undefined" && console.warn("Warning: KaTeX doesn't work in quirks mode. Make sure your website has a suitable doctype.");
        render = function render3() {
          throw new ParseError("KaTeX doesn't work in quirks mode.");
        };
      }
    }
    renderToString = function renderToString2(expression, options) {
      var markup = renderToDomTree(expression, options).toMarkup();
      return markup;
    };
    generateParseTree = function generateParseTree2(expression, options) {
      var settings2 = new Settings(options);
      return parseTree(expression, settings2);
    };
    renderError = function renderError2(error, expression, options) {
      if (options.throwOnError || !(error instanceof ParseError)) {
        throw error;
      }
      var node2 = makeSpan(["katex-error"], [new SymbolNode(expression)]);
      node2.setAttribute("title", error.toString());
      node2.setAttribute("style", "color:" + options.errorColor);
      return node2;
    };
    renderToDomTree = function renderToDomTree2(expression, options) {
      var settings2 = new Settings(options);
      try {
        var tree = parseTree(expression, settings2);
        return buildTree(tree, expression, settings2);
      } catch (error) {
        return renderError(error, expression, settings2);
      }
    };
    renderToHTMLTree = function renderToHTMLTree2(expression, options) {
      var settings2 = new Settings(options);
      try {
        var tree = parseTree(expression, settings2);
        return buildHTMLTree(tree, expression, settings2);
      } catch (error) {
        return renderError(error, expression, settings2);
      }
    };
    version = "0.16.47";
    __domTree = {
      Span,
      Anchor,
      SymbolNode,
      SvgNode,
      PathNode,
      LineNode
    };
    katex = {
      /**
       * Current KaTeX version
       */
      version,
      /**
       * Renders the given LaTeX into an HTML+MathML combination, and adds
       * it as a child to the specified DOM node.
       */
      render,
      /**
       * Renders the given LaTeX into an HTML+MathML combination string,
       * for sending to the client.
       */
      renderToString,
      /**
       * KaTeX error, usually during parsing.
       */
      ParseError,
      /**
       * The schema of Settings
       */
      SETTINGS_SCHEMA,
      /**
       * Parses the given LaTeX into KaTeX's internal parse tree structure,
       * without rendering to HTML or MathML.
       *
       * NOTE: This method is not currently recommended for public use.
       * The internal tree representation is unstable and is very likely
       * to change. Use at your own risk.
       */
      __parse: generateParseTree,
      /**
       * Renders the given LaTeX into an HTML+MathML internal DOM tree
       * representation, without flattening that representation to a string.
       *
       * NOTE: This method is not currently recommended for public use.
       * The internal tree representation is unstable and is very likely
       * to change. Use at your own risk.
       */
      __renderToDomTree: renderToDomTree,
      /**
       * Renders the given LaTeX into an HTML internal DOM tree representation,
       * without MathML and without flattening that representation to a string.
       *
       * NOTE: This method is not currently recommended for public use.
       * The internal tree representation is unstable and is very likely
       * to change. Use at your own risk.
       */
      __renderToHTMLTree: renderToHTMLTree,
      /**
       * extends internal font metrics object with a new object
       * each key in the new object represents a font name
      */
      __setFontMetrics: setFontMetrics,
      /**
       * adds a new symbol to builtin symbols table
       */
      __defineSymbol: defineSymbol,
      /**
       * adds a new function to builtin function list,
       * which directly produce parse tree elements
       * and have their own html/mathml builders
       */
      __defineFunction: defineFunction,
      /**
       * adds a new macro to builtin macro list
       */
      __defineMacro: defineMacro,
      /**
       * Expose the dom tree node types, which can be useful for type checking nodes.
       *
       * NOTE: These methods are not currently recommended for public use.
       * The internal tree representation is unstable and is very likely
       * to change. Use at your own risk.
       */
      __domTree
    };
  }
});

// public/vendor/marked/marked.esm.js
function L() {
  return { async: false, breaks: false, extensions: null, gfm: true, hooks: null, pedantic: false, renderer: null, silent: false, tokenizer: null, walkTokens: null };
}
function G(l3) {
  T2 = l3;
}
function d(l3, e = "") {
  let t = typeof l3 == "string" ? l3 : l3.source, n = { replace: (r, i2) => {
    let s = typeof i2 == "string" ? i2 : i2.source;
    return s = s.replace(m.caret, "$1"), t = t.replace(r, s), n;
  }, getRegex: () => new RegExp(t, e) };
  return n;
}
function w(l3, e) {
  if (e) {
    if (m.escapeTest.test(l3)) return l3.replace(m.escapeReplace, ge);
  } else if (m.escapeTestNoEncode.test(l3)) return l3.replace(m.escapeReplaceNoEncode, ge);
  return l3;
}
function J(l3) {
  try {
    l3 = encodeURI(l3).replace(m.percentDecode, "%");
  } catch {
    return null;
  }
  return l3;
}
function V(l3, e) {
  let t = l3.replace(m.findPipe, (i2, s, a) => {
    let o = false, p = s;
    for (; --p >= 0 && a[p] === "\\"; ) o = !o;
    return o ? "|" : " |";
  }), n = t.split(m.splitPipe), r = 0;
  if (n[0].trim() || n.shift(), n.length > 0 && !n.at(-1)?.trim() && n.pop(), e) if (n.length > e) n.splice(e);
  else for (; n.length < e; ) n.push("");
  for (; r < n.length; r++) n[r] = n[r].trim().replace(m.slashPipe, "|");
  return n;
}
function z(l3, e, t) {
  let n = l3.length;
  if (n === 0) return "";
  let r = 0;
  for (; r < n; ) {
    let i2 = l3.charAt(n - r - 1);
    if (i2 === e && !t) r++;
    else if (i2 !== e && t) r++;
    else break;
  }
  return l3.slice(0, n - r);
}
function fe(l3, e) {
  if (l3.indexOf(e[1]) === -1) return -1;
  let t = 0;
  for (let n = 0; n < l3.length; n++) if (l3[n] === "\\") n++;
  else if (l3[n] === e[0]) t++;
  else if (l3[n] === e[1] && (t--, t < 0)) return n;
  return t > 0 ? -2 : -1;
}
function me(l3, e, t, n, r) {
  let i2 = e.href, s = e.title || null, a = l3[1].replace(r.other.outputLinkReplace, "$1");
  n.state.inLink = true;
  let o = { type: l3[0].charAt(0) === "!" ? "image" : "link", raw: t, href: i2, title: s, text: a, tokens: n.inlineTokens(a) };
  return n.state.inLink = false, o;
}
function Ye(l3, e, t) {
  let n = l3.match(t.other.indentCodeCompensation);
  if (n === null) return e;
  let r = n[1];
  return e.split(`
`).map((i2) => {
    let s = i2.match(t.other.beginningSpace);
    if (s === null) return i2;
    let [a] = s;
    return a.length >= r.length ? i2.slice(r.length) : i2;
  }).join(`
`);
}
function k(l3, e) {
  return _.parse(l3, e);
}
var T2, E, be, m, Re, Te, Oe, I, we, F, ie, oe, ye, j, Pe, Q, Se, $e, v, U, _e, ae, Le, K, re, Me, ze, Ae, Ee, le, Ie, D2, W, ue, Ce, pe, Be, qe, ve, ce, De, He, he, Ze, Ge, Ne, Fe, je, Qe, Ue, q, Ke, de, ke, We, se, X, Xe, N, Je, C, M, Ve, ge, y, x, P, $, b, S2, B, _, Zt, Gt, Nt, Ft, jt, Ut, Kt;
var init_marked_esm = __esm({
  "public/vendor/marked/marked.esm.js"() {
    "use strict";
    T2 = L();
    E = { exec: () => null };
    be = (() => {
      try {
        return !!new RegExp("(?<=1)(?<!1)");
      } catch {
        return false;
      }
    })();
    m = { codeRemoveIndent: /^(?: {1,4}| {0,3}\t)/gm, outputLinkReplace: /\\([\[\]])/g, indentCodeCompensation: /^(\s+)(?:```)/, beginningSpace: /^\s+/, endingHash: /#$/, startingSpaceChar: /^ /, endingSpaceChar: / $/, nonSpaceChar: /[^ ]/, newLineCharGlobal: /\n/g, tabCharGlobal: /\t/g, multipleSpaceGlobal: /\s+/g, blankLine: /^[ \t]*$/, doubleBlankLine: /\n[ \t]*\n[ \t]*$/, blockquoteStart: /^ {0,3}>/, blockquoteSetextReplace: /\n {0,3}((?:=+|-+) *)(?=\n|$)/g, blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm, listReplaceTabs: /^\t+/, listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g, listIsTask: /^\[[ xX]\] /, listReplaceTask: /^\[[ xX]\] +/, anyLine: /\n.*\n/, hrefBrackets: /^<(.*)>$/, tableDelimiter: /[:|]/, tableAlignChars: /^\||\| *$/g, tableRowBlankLine: /\n[ \t]*$/, tableAlignRight: /^ *-+: *$/, tableAlignCenter: /^ *:-+: *$/, tableAlignLeft: /^ *:-+ *$/, startATag: /^<a /i, endATag: /^<\/a>/i, startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i, endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i, startAngleBracket: /^</, endAngleBracket: />$/, pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/, unicodeAlphaNumeric: /[\p{L}\p{N}]/u, escapeTest: /[&<>"']/, escapeReplace: /[&<>"']/g, escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/, escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, unescapeTest: /&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig, caret: /(^|[^\[])\^/g, percentDecode: /%25/g, findPipe: /\|/g, splitPipe: / \|/, slashPipe: /\\\|/g, carriageReturn: /\r\n|\r/g, spaceLine: /^ +$/gm, notSpaceStart: /^\S*/, endingNewline: /\n$/, listItemRegex: (l3) => new RegExp(`^( {0,3}${l3})((?:[	 ][^\\n]*)?(?:\\n|$))`), nextBulletRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`), hrRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`), fencesBeginRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}(?:\`\`\`|~~~)`), headingBeginRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}#`), htmlBeginRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}<(?:[a-z].*>|!--)`, "i") };
    Re = /^(?:[ \t]*(?:\n|$))+/;
    Te = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
    Oe = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/;
    I = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
    we = /^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/;
    F = /(?:[*+-]|\d{1,9}[.)])/;
    ie = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/;
    oe = d(ie).replace(/bull/g, F).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}/).replace(/html/g, / {0,3}<[^\n>]+>\n/).replace(/\|table/g, "").getRegex();
    ye = d(ie).replace(/bull/g, F).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}/).replace(/html/g, / {0,3}<[^\n>]+>\n/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex();
    j = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/;
    Pe = /^[^\n]+/;
    Q = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\])+/;
    Se = d(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", Q).replace("title", /(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex();
    $e = d(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g, F).getRegex();
    v = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
    U = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
    _e = d("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", U).replace("tag", v).replace("attribute", / +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex();
    ae = d(j).replace("hr", I).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)]) ").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", v).getRegex();
    Le = d(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph", ae).getRegex();
    K = { blockquote: Le, code: Te, def: Se, fences: Oe, heading: we, hr: I, html: _e, lheading: oe, list: $e, newline: Re, paragraph: ae, table: E, text: Pe };
    re = d("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", I).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)]) ").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", v).getRegex();
    Me = { ...K, lheading: ye, table: re, paragraph: d(j).replace("hr", I).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("table", re).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)]) ").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", v).getRegex() };
    ze = { ...K, html: d(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment", U).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(), def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/, heading: /^(#{1,6})(.*)(?:\n+|$)/, fences: E, lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/, paragraph: d(j).replace("hr", I).replace("heading", ` *#{1,6} *[^
]`).replace("lheading", oe).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").getRegex() };
    Ae = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
    Ee = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
    le = /^( {2,}|\\)\n(?!\s*$)/;
    Ie = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
    D2 = /[\p{P}\p{S}]/u;
    W = /[\s\p{P}\p{S}]/u;
    ue = /[^\s\p{P}\p{S}]/u;
    Ce = d(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, W).getRegex();
    pe = /(?!~)[\p{P}\p{S}]/u;
    Be = /(?!~)[\s\p{P}\p{S}]/u;
    qe = /(?:[^\s\p{P}\p{S}]|~)/u;
    ve = d(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", be ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )[^<>]*?>/).getRegex();
    ce = /^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/;
    De = d(ce, "u").replace(/punct/g, D2).getRegex();
    He = d(ce, "u").replace(/punct/g, pe).getRegex();
    he = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
    Ze = d(he, "gu").replace(/notPunctSpace/g, ue).replace(/punctSpace/g, W).replace(/punct/g, D2).getRegex();
    Ge = d(he, "gu").replace(/notPunctSpace/g, qe).replace(/punctSpace/g, Be).replace(/punct/g, pe).getRegex();
    Ne = d("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, ue).replace(/punctSpace/g, W).replace(/punct/g, D2).getRegex();
    Fe = d(/\\(punct)/, "gu").replace(/punct/g, D2).getRegex();
    je = d(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
    Qe = d(U).replace("(?:-->|$)", "-->").getRegex();
    Ue = d("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", Qe).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
    q = /(?:\[(?:\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+[^`]*?`+(?!`)|[^\[\]\\`])*?/;
    Ke = d(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace("label", q).replace("href", /<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title", /"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex();
    de = d(/^!?\[(label)\]\[(ref)\]/).replace("label", q).replace("ref", Q).getRegex();
    ke = d(/^!?\[(ref)\](?:\[\])?/).replace("ref", Q).getRegex();
    We = d("reflink|nolink(?!\\()", "g").replace("reflink", de).replace("nolink", ke).getRegex();
    se = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
    X = { _backpedal: E, anyPunctuation: Fe, autolink: je, blockSkip: ve, br: le, code: Ee, del: E, emStrongLDelim: De, emStrongRDelimAst: Ze, emStrongRDelimUnd: Ne, escape: Ae, link: Ke, nolink: ke, punctuation: Ce, reflink: de, reflinkSearch: We, tag: Ue, text: Ie, url: E };
    Xe = { ...X, link: d(/^!?\[(label)\]\((.*?)\)/).replace("label", q).getRegex(), reflink: d(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", q).getRegex() };
    N = { ...X, emStrongRDelimAst: Ge, emStrongLDelim: He, url: d(/^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("protocol", se).replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(), _backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/, del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/, text: d(/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocol:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/).replace("protocol", se).getRegex() };
    Je = { ...N, br: d(le).replace("{2,}", "*").getRegex(), text: d(N.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex() };
    C = { normal: K, gfm: Me, pedantic: ze };
    M = { normal: X, gfm: N, breaks: Je, pedantic: Xe };
    Ve = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    ge = (l3) => Ve[l3];
    y = class {
      options;
      rules;
      lexer;
      constructor(e) {
        this.options = e || T2;
      }
      space(e) {
        let t = this.rules.block.newline.exec(e);
        if (t && t[0].length > 0) return { type: "space", raw: t[0] };
      }
      code(e) {
        let t = this.rules.block.code.exec(e);
        if (t) {
          let n = t[0].replace(this.rules.other.codeRemoveIndent, "");
          return { type: "code", raw: t[0], codeBlockStyle: "indented", text: this.options.pedantic ? n : z(n, `
`) };
        }
      }
      fences(e) {
        let t = this.rules.block.fences.exec(e);
        if (t) {
          let n = t[0], r = Ye(n, t[3] || "", this.rules);
          return { type: "code", raw: n, lang: t[2] ? t[2].trim().replace(this.rules.inline.anyPunctuation, "$1") : t[2], text: r };
        }
      }
      heading(e) {
        let t = this.rules.block.heading.exec(e);
        if (t) {
          let n = t[2].trim();
          if (this.rules.other.endingHash.test(n)) {
            let r = z(n, "#");
            (this.options.pedantic || !r || this.rules.other.endingSpaceChar.test(r)) && (n = r.trim());
          }
          return { type: "heading", raw: t[0], depth: t[1].length, text: n, tokens: this.lexer.inline(n) };
        }
      }
      hr(e) {
        let t = this.rules.block.hr.exec(e);
        if (t) return { type: "hr", raw: z(t[0], `
`) };
      }
      blockquote(e) {
        let t = this.rules.block.blockquote.exec(e);
        if (t) {
          let n = z(t[0], `
`).split(`
`), r = "", i2 = "", s = [];
          for (; n.length > 0; ) {
            let a = false, o = [], p;
            for (p = 0; p < n.length; p++) if (this.rules.other.blockquoteStart.test(n[p])) o.push(n[p]), a = true;
            else if (!a) o.push(n[p]);
            else break;
            n = n.slice(p);
            let u = o.join(`
`), c = u.replace(this.rules.other.blockquoteSetextReplace, `
    $1`).replace(this.rules.other.blockquoteSetextReplace2, "");
            r = r ? `${r}
${u}` : u, i2 = i2 ? `${i2}
${c}` : c;
            let g = this.lexer.state.top;
            if (this.lexer.state.top = true, this.lexer.blockTokens(c, s, true), this.lexer.state.top = g, n.length === 0) break;
            let h = s.at(-1);
            if (h?.type === "code") break;
            if (h?.type === "blockquote") {
              let R = h, f = R.raw + `
` + n.join(`
`), O = this.blockquote(f);
              s[s.length - 1] = O, r = r.substring(0, r.length - R.raw.length) + O.raw, i2 = i2.substring(0, i2.length - R.text.length) + O.text;
              break;
            } else if (h?.type === "list") {
              let R = h, f = R.raw + `
` + n.join(`
`), O = this.list(f);
              s[s.length - 1] = O, r = r.substring(0, r.length - h.raw.length) + O.raw, i2 = i2.substring(0, i2.length - R.raw.length) + O.raw, n = f.substring(s.at(-1).raw.length).split(`
`);
              continue;
            }
          }
          return { type: "blockquote", raw: r, tokens: s, text: i2 };
        }
      }
      list(e) {
        let t = this.rules.block.list.exec(e);
        if (t) {
          let n = t[1].trim(), r = n.length > 1, i2 = { type: "list", raw: "", ordered: r, start: r ? +n.slice(0, -1) : "", loose: false, items: [] };
          n = r ? `\\d{1,9}\\${n.slice(-1)}` : `\\${n}`, this.options.pedantic && (n = r ? n : "[*+-]");
          let s = this.rules.other.listItemRegex(n), a = false;
          for (; e; ) {
            let p = false, u = "", c = "";
            if (!(t = s.exec(e)) || this.rules.block.hr.test(e)) break;
            u = t[0], e = e.substring(u.length);
            let g = t[2].split(`
`, 1)[0].replace(this.rules.other.listReplaceTabs, (H) => " ".repeat(3 * H.length)), h = e.split(`
`, 1)[0], R = !g.trim(), f = 0;
            if (this.options.pedantic ? (f = 2, c = g.trimStart()) : R ? f = t[1].length + 1 : (f = t[2].search(this.rules.other.nonSpaceChar), f = f > 4 ? 1 : f, c = g.slice(f), f += t[1].length), R && this.rules.other.blankLine.test(h) && (u += h + `
`, e = e.substring(h.length + 1), p = true), !p) {
              let H = this.rules.other.nextBulletRegex(f), ee = this.rules.other.hrRegex(f), te = this.rules.other.fencesBeginRegex(f), ne = this.rules.other.headingBeginRegex(f), xe = this.rules.other.htmlBeginRegex(f);
              for (; e; ) {
                let Z = e.split(`
`, 1)[0], A;
                if (h = Z, this.options.pedantic ? (h = h.replace(this.rules.other.listReplaceNesting, "  "), A = h) : A = h.replace(this.rules.other.tabCharGlobal, "    "), te.test(h) || ne.test(h) || xe.test(h) || H.test(h) || ee.test(h)) break;
                if (A.search(this.rules.other.nonSpaceChar) >= f || !h.trim()) c += `
` + A.slice(f);
                else {
                  if (R || g.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4 || te.test(g) || ne.test(g) || ee.test(g)) break;
                  c += `
` + h;
                }
                !R && !h.trim() && (R = true), u += Z + `
`, e = e.substring(Z.length + 1), g = A.slice(f);
              }
            }
            i2.loose || (a ? i2.loose = true : this.rules.other.doubleBlankLine.test(u) && (a = true));
            let O = null, Y;
            this.options.gfm && (O = this.rules.other.listIsTask.exec(c), O && (Y = O[0] !== "[ ] ", c = c.replace(this.rules.other.listReplaceTask, ""))), i2.items.push({ type: "list_item", raw: u, task: !!O, checked: Y, loose: false, text: c, tokens: [] }), i2.raw += u;
          }
          let o = i2.items.at(-1);
          if (o) o.raw = o.raw.trimEnd(), o.text = o.text.trimEnd();
          else return;
          i2.raw = i2.raw.trimEnd();
          for (let p = 0; p < i2.items.length; p++) if (this.lexer.state.top = false, i2.items[p].tokens = this.lexer.blockTokens(i2.items[p].text, []), !i2.loose) {
            let u = i2.items[p].tokens.filter((g) => g.type === "space"), c = u.length > 0 && u.some((g) => this.rules.other.anyLine.test(g.raw));
            i2.loose = c;
          }
          if (i2.loose) for (let p = 0; p < i2.items.length; p++) i2.items[p].loose = true;
          return i2;
        }
      }
      html(e) {
        let t = this.rules.block.html.exec(e);
        if (t) return { type: "html", block: true, raw: t[0], pre: t[1] === "pre" || t[1] === "script" || t[1] === "style", text: t[0] };
      }
      def(e) {
        let t = this.rules.block.def.exec(e);
        if (t) {
          let n = t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal, " "), r = t[2] ? t[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", i2 = t[3] ? t[3].substring(1, t[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : t[3];
          return { type: "def", tag: n, raw: t[0], href: r, title: i2 };
        }
      }
      table(e) {
        let t = this.rules.block.table.exec(e);
        if (!t || !this.rules.other.tableDelimiter.test(t[2])) return;
        let n = V(t[1]), r = t[2].replace(this.rules.other.tableAlignChars, "").split("|"), i2 = t[3]?.trim() ? t[3].replace(this.rules.other.tableRowBlankLine, "").split(`
`) : [], s = { type: "table", raw: t[0], header: [], align: [], rows: [] };
        if (n.length === r.length) {
          for (let a of r) this.rules.other.tableAlignRight.test(a) ? s.align.push("right") : this.rules.other.tableAlignCenter.test(a) ? s.align.push("center") : this.rules.other.tableAlignLeft.test(a) ? s.align.push("left") : s.align.push(null);
          for (let a = 0; a < n.length; a++) s.header.push({ text: n[a], tokens: this.lexer.inline(n[a]), header: true, align: s.align[a] });
          for (let a of i2) s.rows.push(V(a, s.header.length).map((o, p) => ({ text: o, tokens: this.lexer.inline(o), header: false, align: s.align[p] })));
          return s;
        }
      }
      lheading(e) {
        let t = this.rules.block.lheading.exec(e);
        if (t) return { type: "heading", raw: t[0], depth: t[2].charAt(0) === "=" ? 1 : 2, text: t[1], tokens: this.lexer.inline(t[1]) };
      }
      paragraph(e) {
        let t = this.rules.block.paragraph.exec(e);
        if (t) {
          let n = t[1].charAt(t[1].length - 1) === `
` ? t[1].slice(0, -1) : t[1];
          return { type: "paragraph", raw: t[0], text: n, tokens: this.lexer.inline(n) };
        }
      }
      text(e) {
        let t = this.rules.block.text.exec(e);
        if (t) return { type: "text", raw: t[0], text: t[0], tokens: this.lexer.inline(t[0]) };
      }
      escape(e) {
        let t = this.rules.inline.escape.exec(e);
        if (t) return { type: "escape", raw: t[0], text: t[1] };
      }
      tag(e) {
        let t = this.rules.inline.tag.exec(e);
        if (t) return !this.lexer.state.inLink && this.rules.other.startATag.test(t[0]) ? this.lexer.state.inLink = true : this.lexer.state.inLink && this.rules.other.endATag.test(t[0]) && (this.lexer.state.inLink = false), !this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(t[0]) ? this.lexer.state.inRawBlock = true : this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(t[0]) && (this.lexer.state.inRawBlock = false), { type: "html", raw: t[0], inLink: this.lexer.state.inLink, inRawBlock: this.lexer.state.inRawBlock, block: false, text: t[0] };
      }
      link(e) {
        let t = this.rules.inline.link.exec(e);
        if (t) {
          let n = t[2].trim();
          if (!this.options.pedantic && this.rules.other.startAngleBracket.test(n)) {
            if (!this.rules.other.endAngleBracket.test(n)) return;
            let s = z(n.slice(0, -1), "\\");
            if ((n.length - s.length) % 2 === 0) return;
          } else {
            let s = fe(t[2], "()");
            if (s === -2) return;
            if (s > -1) {
              let o = (t[0].indexOf("!") === 0 ? 5 : 4) + t[1].length + s;
              t[2] = t[2].substring(0, s), t[0] = t[0].substring(0, o).trim(), t[3] = "";
            }
          }
          let r = t[2], i2 = "";
          if (this.options.pedantic) {
            let s = this.rules.other.pedanticHrefTitle.exec(r);
            s && (r = s[1], i2 = s[3]);
          } else i2 = t[3] ? t[3].slice(1, -1) : "";
          return r = r.trim(), this.rules.other.startAngleBracket.test(r) && (this.options.pedantic && !this.rules.other.endAngleBracket.test(n) ? r = r.slice(1) : r = r.slice(1, -1)), me(t, { href: r && r.replace(this.rules.inline.anyPunctuation, "$1"), title: i2 && i2.replace(this.rules.inline.anyPunctuation, "$1") }, t[0], this.lexer, this.rules);
        }
      }
      reflink(e, t) {
        let n;
        if ((n = this.rules.inline.reflink.exec(e)) || (n = this.rules.inline.nolink.exec(e))) {
          let r = (n[2] || n[1]).replace(this.rules.other.multipleSpaceGlobal, " "), i2 = t[r.toLowerCase()];
          if (!i2) {
            let s = n[0].charAt(0);
            return { type: "text", raw: s, text: s };
          }
          return me(n, i2, n[0], this.lexer, this.rules);
        }
      }
      emStrong(e, t, n = "") {
        let r = this.rules.inline.emStrongLDelim.exec(e);
        if (!r || r[3] && n.match(this.rules.other.unicodeAlphaNumeric)) return;
        if (!(r[1] || r[2] || "") || !n || this.rules.inline.punctuation.exec(n)) {
          let s = [...r[0]].length - 1, a, o, p = s, u = 0, c = r[0][0] === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd;
          for (c.lastIndex = 0, t = t.slice(-1 * e.length + s); (r = c.exec(t)) != null; ) {
            if (a = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !a) continue;
            if (o = [...a].length, r[3] || r[4]) {
              p += o;
              continue;
            } else if ((r[5] || r[6]) && s % 3 && !((s + o) % 3)) {
              u += o;
              continue;
            }
            if (p -= o, p > 0) continue;
            o = Math.min(o, o + p + u);
            let g = [...r[0]][0].length, h = e.slice(0, s + r.index + g + o);
            if (Math.min(s, o) % 2) {
              let f = h.slice(1, -1);
              return { type: "em", raw: h, text: f, tokens: this.lexer.inlineTokens(f) };
            }
            let R = h.slice(2, -2);
            return { type: "strong", raw: h, text: R, tokens: this.lexer.inlineTokens(R) };
          }
        }
      }
      codespan(e) {
        let t = this.rules.inline.code.exec(e);
        if (t) {
          let n = t[2].replace(this.rules.other.newLineCharGlobal, " "), r = this.rules.other.nonSpaceChar.test(n), i2 = this.rules.other.startingSpaceChar.test(n) && this.rules.other.endingSpaceChar.test(n);
          return r && i2 && (n = n.substring(1, n.length - 1)), { type: "codespan", raw: t[0], text: n };
        }
      }
      br(e) {
        let t = this.rules.inline.br.exec(e);
        if (t) return { type: "br", raw: t[0] };
      }
      del(e) {
        let t = this.rules.inline.del.exec(e);
        if (t) return { type: "del", raw: t[0], text: t[2], tokens: this.lexer.inlineTokens(t[2]) };
      }
      autolink(e) {
        let t = this.rules.inline.autolink.exec(e);
        if (t) {
          let n, r;
          return t[2] === "@" ? (n = t[1], r = "mailto:" + n) : (n = t[1], r = n), { type: "link", raw: t[0], text: n, href: r, tokens: [{ type: "text", raw: n, text: n }] };
        }
      }
      url(e) {
        let t;
        if (t = this.rules.inline.url.exec(e)) {
          let n, r;
          if (t[2] === "@") n = t[0], r = "mailto:" + n;
          else {
            let i2;
            do
              i2 = t[0], t[0] = this.rules.inline._backpedal.exec(t[0])?.[0] ?? "";
            while (i2 !== t[0]);
            n = t[0], t[1] === "www." ? r = "http://" + t[0] : r = t[0];
          }
          return { type: "link", raw: t[0], text: n, href: r, tokens: [{ type: "text", raw: n, text: n }] };
        }
      }
      inlineText(e) {
        let t = this.rules.inline.text.exec(e);
        if (t) {
          let n = this.lexer.state.inRawBlock;
          return { type: "text", raw: t[0], text: t[0], escaped: n };
        }
      }
    };
    x = class l {
      tokens;
      options;
      state;
      tokenizer;
      inlineQueue;
      constructor(e) {
        this.tokens = [], this.tokens.links = /* @__PURE__ */ Object.create(null), this.options = e || T2, this.options.tokenizer = this.options.tokenizer || new y(), this.tokenizer = this.options.tokenizer, this.tokenizer.options = this.options, this.tokenizer.lexer = this, this.inlineQueue = [], this.state = { inLink: false, inRawBlock: false, top: true };
        let t = { other: m, block: C.normal, inline: M.normal };
        this.options.pedantic ? (t.block = C.pedantic, t.inline = M.pedantic) : this.options.gfm && (t.block = C.gfm, this.options.breaks ? t.inline = M.breaks : t.inline = M.gfm), this.tokenizer.rules = t;
      }
      static get rules() {
        return { block: C, inline: M };
      }
      static lex(e, t) {
        return new l(t).lex(e);
      }
      static lexInline(e, t) {
        return new l(t).inlineTokens(e);
      }
      lex(e) {
        e = e.replace(m.carriageReturn, `
`), this.blockTokens(e, this.tokens);
        for (let t = 0; t < this.inlineQueue.length; t++) {
          let n = this.inlineQueue[t];
          this.inlineTokens(n.src, n.tokens);
        }
        return this.inlineQueue = [], this.tokens;
      }
      blockTokens(e, t = [], n = false) {
        for (this.options.pedantic && (e = e.replace(m.tabCharGlobal, "    ").replace(m.spaceLine, "")); e; ) {
          let r;
          if (this.options.extensions?.block?.some((s) => (r = s.call({ lexer: this }, e, t)) ? (e = e.substring(r.raw.length), t.push(r), true) : false)) continue;
          if (r = this.tokenizer.space(e)) {
            e = e.substring(r.raw.length);
            let s = t.at(-1);
            r.raw.length === 1 && s !== void 0 ? s.raw += `
` : t.push(r);
            continue;
          }
          if (r = this.tokenizer.code(e)) {
            e = e.substring(r.raw.length);
            let s = t.at(-1);
            s?.type === "paragraph" || s?.type === "text" ? (s.raw += (s.raw.endsWith(`
`) ? "" : `
`) + r.raw, s.text += `
` + r.text, this.inlineQueue.at(-1).src = s.text) : t.push(r);
            continue;
          }
          if (r = this.tokenizer.fences(e)) {
            e = e.substring(r.raw.length), t.push(r);
            continue;
          }
          if (r = this.tokenizer.heading(e)) {
            e = e.substring(r.raw.length), t.push(r);
            continue;
          }
          if (r = this.tokenizer.hr(e)) {
            e = e.substring(r.raw.length), t.push(r);
            continue;
          }
          if (r = this.tokenizer.blockquote(e)) {
            e = e.substring(r.raw.length), t.push(r);
            continue;
          }
          if (r = this.tokenizer.list(e)) {
            e = e.substring(r.raw.length), t.push(r);
            continue;
          }
          if (r = this.tokenizer.html(e)) {
            e = e.substring(r.raw.length), t.push(r);
            continue;
          }
          if (r = this.tokenizer.def(e)) {
            e = e.substring(r.raw.length);
            let s = t.at(-1);
            s?.type === "paragraph" || s?.type === "text" ? (s.raw += (s.raw.endsWith(`
`) ? "" : `
`) + r.raw, s.text += `
` + r.raw, this.inlineQueue.at(-1).src = s.text) : this.tokens.links[r.tag] || (this.tokens.links[r.tag] = { href: r.href, title: r.title }, t.push(r));
            continue;
          }
          if (r = this.tokenizer.table(e)) {
            e = e.substring(r.raw.length), t.push(r);
            continue;
          }
          if (r = this.tokenizer.lheading(e)) {
            e = e.substring(r.raw.length), t.push(r);
            continue;
          }
          let i2 = e;
          if (this.options.extensions?.startBlock) {
            let s = 1 / 0, a = e.slice(1), o;
            this.options.extensions.startBlock.forEach((p) => {
              o = p.call({ lexer: this }, a), typeof o == "number" && o >= 0 && (s = Math.min(s, o));
            }), s < 1 / 0 && s >= 0 && (i2 = e.substring(0, s + 1));
          }
          if (this.state.top && (r = this.tokenizer.paragraph(i2))) {
            let s = t.at(-1);
            n && s?.type === "paragraph" ? (s.raw += (s.raw.endsWith(`
`) ? "" : `
`) + r.raw, s.text += `
` + r.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = s.text) : t.push(r), n = i2.length !== e.length, e = e.substring(r.raw.length);
            continue;
          }
          if (r = this.tokenizer.text(e)) {
            e = e.substring(r.raw.length);
            let s = t.at(-1);
            s?.type === "text" ? (s.raw += (s.raw.endsWith(`
`) ? "" : `
`) + r.raw, s.text += `
` + r.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = s.text) : t.push(r);
            continue;
          }
          if (e) {
            let s = "Infinite loop on byte: " + e.charCodeAt(0);
            if (this.options.silent) {
              console.error(s);
              break;
            } else throw new Error(s);
          }
        }
        return this.state.top = true, t;
      }
      inline(e, t = []) {
        return this.inlineQueue.push({ src: e, tokens: t }), t;
      }
      inlineTokens(e, t = []) {
        let n = e, r = null;
        if (this.tokens.links) {
          let o = Object.keys(this.tokens.links);
          if (o.length > 0) for (; (r = this.tokenizer.rules.inline.reflinkSearch.exec(n)) != null; ) o.includes(r[0].slice(r[0].lastIndexOf("[") + 1, -1)) && (n = n.slice(0, r.index) + "[" + "a".repeat(r[0].length - 2) + "]" + n.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex));
        }
        for (; (r = this.tokenizer.rules.inline.anyPunctuation.exec(n)) != null; ) n = n.slice(0, r.index) + "++" + n.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);
        let i2;
        for (; (r = this.tokenizer.rules.inline.blockSkip.exec(n)) != null; ) i2 = r[2] ? r[2].length : 0, n = n.slice(0, r.index + i2) + "[" + "a".repeat(r[0].length - i2 - 2) + "]" + n.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);
        n = this.options.hooks?.emStrongMask?.call({ lexer: this }, n) ?? n;
        let s = false, a = "";
        for (; e; ) {
          s || (a = ""), s = false;
          let o;
          if (this.options.extensions?.inline?.some((u) => (o = u.call({ lexer: this }, e, t)) ? (e = e.substring(o.raw.length), t.push(o), true) : false)) continue;
          if (o = this.tokenizer.escape(e)) {
            e = e.substring(o.raw.length), t.push(o);
            continue;
          }
          if (o = this.tokenizer.tag(e)) {
            e = e.substring(o.raw.length), t.push(o);
            continue;
          }
          if (o = this.tokenizer.link(e)) {
            e = e.substring(o.raw.length), t.push(o);
            continue;
          }
          if (o = this.tokenizer.reflink(e, this.tokens.links)) {
            e = e.substring(o.raw.length);
            let u = t.at(-1);
            o.type === "text" && u?.type === "text" ? (u.raw += o.raw, u.text += o.text) : t.push(o);
            continue;
          }
          if (o = this.tokenizer.emStrong(e, n, a)) {
            e = e.substring(o.raw.length), t.push(o);
            continue;
          }
          if (o = this.tokenizer.codespan(e)) {
            e = e.substring(o.raw.length), t.push(o);
            continue;
          }
          if (o = this.tokenizer.br(e)) {
            e = e.substring(o.raw.length), t.push(o);
            continue;
          }
          if (o = this.tokenizer.del(e)) {
            e = e.substring(o.raw.length), t.push(o);
            continue;
          }
          if (o = this.tokenizer.autolink(e)) {
            e = e.substring(o.raw.length), t.push(o);
            continue;
          }
          if (!this.state.inLink && (o = this.tokenizer.url(e))) {
            e = e.substring(o.raw.length), t.push(o);
            continue;
          }
          let p = e;
          if (this.options.extensions?.startInline) {
            let u = 1 / 0, c = e.slice(1), g;
            this.options.extensions.startInline.forEach((h) => {
              g = h.call({ lexer: this }, c), typeof g == "number" && g >= 0 && (u = Math.min(u, g));
            }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
          }
          if (o = this.tokenizer.inlineText(p)) {
            e = e.substring(o.raw.length), o.raw.slice(-1) !== "_" && (a = o.raw.slice(-1)), s = true;
            let u = t.at(-1);
            u?.type === "text" ? (u.raw += o.raw, u.text += o.text) : t.push(o);
            continue;
          }
          if (e) {
            let u = "Infinite loop on byte: " + e.charCodeAt(0);
            if (this.options.silent) {
              console.error(u);
              break;
            } else throw new Error(u);
          }
        }
        return t;
      }
    };
    P = class {
      options;
      parser;
      constructor(e) {
        this.options = e || T2;
      }
      space(e) {
        return "";
      }
      code({ text: e, lang: t, escaped: n }) {
        let r = (t || "").match(m.notSpaceStart)?.[0], i2 = e.replace(m.endingNewline, "") + `
`;
        return r ? '<pre><code class="language-' + w(r) + '">' + (n ? i2 : w(i2, true)) + `</code></pre>
` : "<pre><code>" + (n ? i2 : w(i2, true)) + `</code></pre>
`;
      }
      blockquote({ tokens: e }) {
        return `<blockquote>
${this.parser.parse(e)}</blockquote>
`;
      }
      html({ text: e }) {
        return e;
      }
      def(e) {
        return "";
      }
      heading({ tokens: e, depth: t }) {
        return `<h${t}>${this.parser.parseInline(e)}</h${t}>
`;
      }
      hr(e) {
        return `<hr>
`;
      }
      list(e) {
        let t = e.ordered, n = e.start, r = "";
        for (let a = 0; a < e.items.length; a++) {
          let o = e.items[a];
          r += this.listitem(o);
        }
        let i2 = t ? "ol" : "ul", s = t && n !== 1 ? ' start="' + n + '"' : "";
        return "<" + i2 + s + `>
` + r + "</" + i2 + `>
`;
      }
      listitem(e) {
        let t = "";
        if (e.task) {
          let n = this.checkbox({ checked: !!e.checked });
          e.loose ? e.tokens[0]?.type === "paragraph" ? (e.tokens[0].text = n + " " + e.tokens[0].text, e.tokens[0].tokens && e.tokens[0].tokens.length > 0 && e.tokens[0].tokens[0].type === "text" && (e.tokens[0].tokens[0].text = n + " " + w(e.tokens[0].tokens[0].text), e.tokens[0].tokens[0].escaped = true)) : e.tokens.unshift({ type: "text", raw: n + " ", text: n + " ", escaped: true }) : t += n + " ";
        }
        return t += this.parser.parse(e.tokens, !!e.loose), `<li>${t}</li>
`;
      }
      checkbox({ checked: e }) {
        return "<input " + (e ? 'checked="" ' : "") + 'disabled="" type="checkbox">';
      }
      paragraph({ tokens: e }) {
        return `<p>${this.parser.parseInline(e)}</p>
`;
      }
      table(e) {
        let t = "", n = "";
        for (let i2 = 0; i2 < e.header.length; i2++) n += this.tablecell(e.header[i2]);
        t += this.tablerow({ text: n });
        let r = "";
        for (let i2 = 0; i2 < e.rows.length; i2++) {
          let s = e.rows[i2];
          n = "";
          for (let a = 0; a < s.length; a++) n += this.tablecell(s[a]);
          r += this.tablerow({ text: n });
        }
        return r && (r = `<tbody>${r}</tbody>`), `<table>
<thead>
` + t + `</thead>
` + r + `</table>
`;
      }
      tablerow({ text: e }) {
        return `<tr>
${e}</tr>
`;
      }
      tablecell(e) {
        let t = this.parser.parseInline(e.tokens), n = e.header ? "th" : "td";
        return (e.align ? `<${n} align="${e.align}">` : `<${n}>`) + t + `</${n}>
`;
      }
      strong({ tokens: e }) {
        return `<strong>${this.parser.parseInline(e)}</strong>`;
      }
      em({ tokens: e }) {
        return `<em>${this.parser.parseInline(e)}</em>`;
      }
      codespan({ text: e }) {
        return `<code>${w(e, true)}</code>`;
      }
      br(e) {
        return "<br>";
      }
      del({ tokens: e }) {
        return `<del>${this.parser.parseInline(e)}</del>`;
      }
      link({ href: e, title: t, tokens: n }) {
        let r = this.parser.parseInline(n), i2 = J(e);
        if (i2 === null) return r;
        e = i2;
        let s = '<a href="' + e + '"';
        return t && (s += ' title="' + w(t) + '"'), s += ">" + r + "</a>", s;
      }
      image({ href: e, title: t, text: n, tokens: r }) {
        r && (n = this.parser.parseInline(r, this.parser.textRenderer));
        let i2 = J(e);
        if (i2 === null) return w(n);
        e = i2;
        let s = `<img src="${e}" alt="${n}"`;
        return t && (s += ` title="${w(t)}"`), s += ">", s;
      }
      text(e) {
        return "tokens" in e && e.tokens ? this.parser.parseInline(e.tokens) : "escaped" in e && e.escaped ? e.text : w(e.text);
      }
    };
    $ = class {
      strong({ text: e }) {
        return e;
      }
      em({ text: e }) {
        return e;
      }
      codespan({ text: e }) {
        return e;
      }
      del({ text: e }) {
        return e;
      }
      html({ text: e }) {
        return e;
      }
      text({ text: e }) {
        return e;
      }
      link({ text: e }) {
        return "" + e;
      }
      image({ text: e }) {
        return "" + e;
      }
      br() {
        return "";
      }
    };
    b = class l2 {
      options;
      renderer;
      textRenderer;
      constructor(e) {
        this.options = e || T2, this.options.renderer = this.options.renderer || new P(), this.renderer = this.options.renderer, this.renderer.options = this.options, this.renderer.parser = this, this.textRenderer = new $();
      }
      static parse(e, t) {
        return new l2(t).parse(e);
      }
      static parseInline(e, t) {
        return new l2(t).parseInline(e);
      }
      parse(e, t = true) {
        let n = "";
        for (let r = 0; r < e.length; r++) {
          let i2 = e[r];
          if (this.options.extensions?.renderers?.[i2.type]) {
            let a = i2, o = this.options.extensions.renderers[a.type].call({ parser: this }, a);
            if (o !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "html", "def", "paragraph", "text"].includes(a.type)) {
              n += o || "";
              continue;
            }
          }
          let s = i2;
          switch (s.type) {
            case "space": {
              n += this.renderer.space(s);
              continue;
            }
            case "hr": {
              n += this.renderer.hr(s);
              continue;
            }
            case "heading": {
              n += this.renderer.heading(s);
              continue;
            }
            case "code": {
              n += this.renderer.code(s);
              continue;
            }
            case "table": {
              n += this.renderer.table(s);
              continue;
            }
            case "blockquote": {
              n += this.renderer.blockquote(s);
              continue;
            }
            case "list": {
              n += this.renderer.list(s);
              continue;
            }
            case "html": {
              n += this.renderer.html(s);
              continue;
            }
            case "def": {
              n += this.renderer.def(s);
              continue;
            }
            case "paragraph": {
              n += this.renderer.paragraph(s);
              continue;
            }
            case "text": {
              let a = s, o = this.renderer.text(a);
              for (; r + 1 < e.length && e[r + 1].type === "text"; ) a = e[++r], o += `
` + this.renderer.text(a);
              t ? n += this.renderer.paragraph({ type: "paragraph", raw: o, text: o, tokens: [{ type: "text", raw: o, text: o, escaped: true }] }) : n += o;
              continue;
            }
            default: {
              let a = 'Token with "' + s.type + '" type was not found.';
              if (this.options.silent) return console.error(a), "";
              throw new Error(a);
            }
          }
        }
        return n;
      }
      parseInline(e, t = this.renderer) {
        let n = "";
        for (let r = 0; r < e.length; r++) {
          let i2 = e[r];
          if (this.options.extensions?.renderers?.[i2.type]) {
            let a = this.options.extensions.renderers[i2.type].call({ parser: this }, i2);
            if (a !== false || !["escape", "html", "link", "image", "strong", "em", "codespan", "br", "del", "text"].includes(i2.type)) {
              n += a || "";
              continue;
            }
          }
          let s = i2;
          switch (s.type) {
            case "escape": {
              n += t.text(s);
              break;
            }
            case "html": {
              n += t.html(s);
              break;
            }
            case "link": {
              n += t.link(s);
              break;
            }
            case "image": {
              n += t.image(s);
              break;
            }
            case "strong": {
              n += t.strong(s);
              break;
            }
            case "em": {
              n += t.em(s);
              break;
            }
            case "codespan": {
              n += t.codespan(s);
              break;
            }
            case "br": {
              n += t.br(s);
              break;
            }
            case "del": {
              n += t.del(s);
              break;
            }
            case "text": {
              n += t.text(s);
              break;
            }
            default: {
              let a = 'Token with "' + s.type + '" type was not found.';
              if (this.options.silent) return console.error(a), "";
              throw new Error(a);
            }
          }
        }
        return n;
      }
    };
    S2 = class {
      options;
      block;
      constructor(e) {
        this.options = e || T2;
      }
      static passThroughHooks = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens", "emStrongMask"]);
      static passThroughHooksRespectAsync = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens"]);
      preprocess(e) {
        return e;
      }
      postprocess(e) {
        return e;
      }
      processAllTokens(e) {
        return e;
      }
      emStrongMask(e) {
        return e;
      }
      provideLexer() {
        return this.block ? x.lex : x.lexInline;
      }
      provideParser() {
        return this.block ? b.parse : b.parseInline;
      }
    };
    B = class {
      defaults = L();
      options = this.setOptions;
      parse = this.parseMarkdown(true);
      parseInline = this.parseMarkdown(false);
      Parser = b;
      Renderer = P;
      TextRenderer = $;
      Lexer = x;
      Tokenizer = y;
      Hooks = S2;
      constructor(...e) {
        this.use(...e);
      }
      walkTokens(e, t) {
        let n = [];
        for (let r of e) switch (n = n.concat(t.call(this, r)), r.type) {
          case "table": {
            let i2 = r;
            for (let s of i2.header) n = n.concat(this.walkTokens(s.tokens, t));
            for (let s of i2.rows) for (let a of s) n = n.concat(this.walkTokens(a.tokens, t));
            break;
          }
          case "list": {
            let i2 = r;
            n = n.concat(this.walkTokens(i2.items, t));
            break;
          }
          default: {
            let i2 = r;
            this.defaults.extensions?.childTokens?.[i2.type] ? this.defaults.extensions.childTokens[i2.type].forEach((s) => {
              let a = i2[s].flat(1 / 0);
              n = n.concat(this.walkTokens(a, t));
            }) : i2.tokens && (n = n.concat(this.walkTokens(i2.tokens, t)));
          }
        }
        return n;
      }
      use(...e) {
        let t = this.defaults.extensions || { renderers: {}, childTokens: {} };
        return e.forEach((n) => {
          let r = { ...n };
          if (r.async = this.defaults.async || r.async || false, n.extensions && (n.extensions.forEach((i2) => {
            if (!i2.name) throw new Error("extension name required");
            if ("renderer" in i2) {
              let s = t.renderers[i2.name];
              s ? t.renderers[i2.name] = function(...a) {
                let o = i2.renderer.apply(this, a);
                return o === false && (o = s.apply(this, a)), o;
              } : t.renderers[i2.name] = i2.renderer;
            }
            if ("tokenizer" in i2) {
              if (!i2.level || i2.level !== "block" && i2.level !== "inline") throw new Error("extension level must be 'block' or 'inline'");
              let s = t[i2.level];
              s ? s.unshift(i2.tokenizer) : t[i2.level] = [i2.tokenizer], i2.start && (i2.level === "block" ? t.startBlock ? t.startBlock.push(i2.start) : t.startBlock = [i2.start] : i2.level === "inline" && (t.startInline ? t.startInline.push(i2.start) : t.startInline = [i2.start]));
            }
            "childTokens" in i2 && i2.childTokens && (t.childTokens[i2.name] = i2.childTokens);
          }), r.extensions = t), n.renderer) {
            let i2 = this.defaults.renderer || new P(this.defaults);
            for (let s in n.renderer) {
              if (!(s in i2)) throw new Error(`renderer '${s}' does not exist`);
              if (["options", "parser"].includes(s)) continue;
              let a = s, o = n.renderer[a], p = i2[a];
              i2[a] = (...u) => {
                let c = o.apply(i2, u);
                return c === false && (c = p.apply(i2, u)), c || "";
              };
            }
            r.renderer = i2;
          }
          if (n.tokenizer) {
            let i2 = this.defaults.tokenizer || new y(this.defaults);
            for (let s in n.tokenizer) {
              if (!(s in i2)) throw new Error(`tokenizer '${s}' does not exist`);
              if (["options", "rules", "lexer"].includes(s)) continue;
              let a = s, o = n.tokenizer[a], p = i2[a];
              i2[a] = (...u) => {
                let c = o.apply(i2, u);
                return c === false && (c = p.apply(i2, u)), c;
              };
            }
            r.tokenizer = i2;
          }
          if (n.hooks) {
            let i2 = this.defaults.hooks || new S2();
            for (let s in n.hooks) {
              if (!(s in i2)) throw new Error(`hook '${s}' does not exist`);
              if (["options", "block"].includes(s)) continue;
              let a = s, o = n.hooks[a], p = i2[a];
              S2.passThroughHooks.has(s) ? i2[a] = (u) => {
                if (this.defaults.async && S2.passThroughHooksRespectAsync.has(s)) return (async () => {
                  let g = await o.call(i2, u);
                  return p.call(i2, g);
                })();
                let c = o.call(i2, u);
                return p.call(i2, c);
              } : i2[a] = (...u) => {
                if (this.defaults.async) return (async () => {
                  let g = await o.apply(i2, u);
                  return g === false && (g = await p.apply(i2, u)), g;
                })();
                let c = o.apply(i2, u);
                return c === false && (c = p.apply(i2, u)), c;
              };
            }
            r.hooks = i2;
          }
          if (n.walkTokens) {
            let i2 = this.defaults.walkTokens, s = n.walkTokens;
            r.walkTokens = function(a) {
              let o = [];
              return o.push(s.call(this, a)), i2 && (o = o.concat(i2.call(this, a))), o;
            };
          }
          this.defaults = { ...this.defaults, ...r };
        }), this;
      }
      setOptions(e) {
        return this.defaults = { ...this.defaults, ...e }, this;
      }
      lexer(e, t) {
        return x.lex(e, t ?? this.defaults);
      }
      parser(e, t) {
        return b.parse(e, t ?? this.defaults);
      }
      parseMarkdown(e) {
        return (n, r) => {
          let i2 = { ...r }, s = { ...this.defaults, ...i2 }, a = this.onError(!!s.silent, !!s.async);
          if (this.defaults.async === true && i2.async === false) return a(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
          if (typeof n > "u" || n === null) return a(new Error("marked(): input parameter is undefined or null"));
          if (typeof n != "string") return a(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(n) + ", string expected"));
          if (s.hooks && (s.hooks.options = s, s.hooks.block = e), s.async) return (async () => {
            let o = s.hooks ? await s.hooks.preprocess(n) : n, u = await (s.hooks ? await s.hooks.provideLexer() : e ? x.lex : x.lexInline)(o, s), c = s.hooks ? await s.hooks.processAllTokens(u) : u;
            s.walkTokens && await Promise.all(this.walkTokens(c, s.walkTokens));
            let h = await (s.hooks ? await s.hooks.provideParser() : e ? b.parse : b.parseInline)(c, s);
            return s.hooks ? await s.hooks.postprocess(h) : h;
          })().catch(a);
          try {
            s.hooks && (n = s.hooks.preprocess(n));
            let p = (s.hooks ? s.hooks.provideLexer() : e ? x.lex : x.lexInline)(n, s);
            s.hooks && (p = s.hooks.processAllTokens(p)), s.walkTokens && this.walkTokens(p, s.walkTokens);
            let c = (s.hooks ? s.hooks.provideParser() : e ? b.parse : b.parseInline)(p, s);
            return s.hooks && (c = s.hooks.postprocess(c)), c;
          } catch (o) {
            return a(o);
          }
        };
      }
      onError(e, t) {
        return (n) => {
          if (n.message += `
Please report this to https://github.com/markedjs/marked.`, e) {
            let r = "<p>An error occurred:</p><pre>" + w(n.message + "", true) + "</pre>";
            return t ? Promise.resolve(r) : r;
          }
          if (t) return Promise.reject(n);
          throw n;
        };
      }
    };
    _ = new B();
    k.options = k.setOptions = function(l3) {
      return _.setOptions(l3), k.defaults = _.defaults, G(k.defaults), k;
    };
    k.getDefaults = L;
    k.defaults = T2;
    k.use = function(...l3) {
      return _.use(...l3), k.defaults = _.defaults, G(k.defaults), k;
    };
    k.walkTokens = function(l3, e) {
      return _.walkTokens(l3, e);
    };
    k.parseInline = _.parseInline;
    k.Parser = b;
    k.parser = b.parse;
    k.Renderer = P;
    k.TextRenderer = $;
    k.Lexer = x;
    k.lexer = x.lex;
    k.Tokenizer = y;
    k.Hooks = S2;
    k.parse = k;
    Zt = k.options;
    Gt = k.setOptions;
    Nt = k.use;
    Ft = k.walkTokens;
    jt = k.parseInline;
    Ut = b.parse;
    Kt = x.lex;
  }
});

// public/markdown.js
var markdown_exports = {};
__export(markdown_exports, {
  renderMarkdown: () => renderMarkdown,
  safeLinkHref: () => safeLinkHref
});
function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
function safeLinkHref(value) {
  const href = String(value ?? "").trim();
  if (!href || /[\u0000-\u001f\u007f-\u009f]/.test(href)) return null;
  try {
    const parsed = new URL(href, "https://markdown.invalid/");
    return ["http:", "https:", "mailto:"].includes(parsed.protocol) ? href : null;
  } catch {
    return null;
  }
}
function safeImageSource(value) {
  const source = String(value ?? "").trim();
  if (/^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(source)) return source;
  if (/^(?:\.?\.?\/|#|\?)/.test(source) && !source.startsWith("//")) return source;
  return null;
}
function renderFormula(formula, displayMode) {
  const rendered = katex.renderToString(formula.trim(), {
    displayMode,
    output: "htmlAndMathml",
    strict: "ignore",
    throwOnError: false,
    trust: false
  });
  return displayMode ? `<div class="math-display"><div class="math-scroll">${rendered}</div></div>
` : `<span class="math-inline">${rendered}</span>`;
}
function createRenderer() {
  const renderer = new markdownParser.Renderer();
  renderer.html = ({ text: text2 }) => escapeHtml(text2);
  renderer.link = function({ href, title, tokens }) {
    const label = this.parser.parseInline(tokens);
    const safeHref = safeLinkHref(href);
    if (!safeHref) return label;
    const titleAttribute = title ? ` title="${escapeHtml(title)}"` : "";
    return `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer"${titleAttribute}>${label}</a>`;
  };
  renderer.image = ({ href, title, text: text2 }) => {
    const source = safeImageSource(href);
    const alt = escapeHtml(text2 || "\u56FE\u7247");
    if (!source) return `<span class="markdown-image-alt">[${alt}]</span>`;
    const titleAttribute = title ? ` title="${escapeHtml(title)}"` : "";
    return `<img src="${escapeHtml(source)}" alt="${alt}" loading="lazy"${titleAttribute}>`;
  };
  return renderer;
}
function renderMarkdown(markdown) {
  return markdownParser.parse(String(markdown ?? ""), {
    async: false,
    renderer: createRenderer()
  });
}
var mathBlock, mathInline, markdownParser;
var init_markdown = __esm({
  "public/markdown.js"() {
    "use strict";
    init_katex();
    init_marked_esm();
    mathBlock = {
      name: "mathBlock",
      level: "block",
      start(source) {
        const positions = [source.indexOf("$$"), source.indexOf("\\["), source.indexOf("\\begin{")].filter((position) => position >= 0);
        return positions.length ? Math.min(...positions) : void 0;
      },
      tokenizer(source) {
        const delimited = /^ {0,3}(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])(?:[ \t]*\n+|[ \t]*$)/.exec(source);
        if (delimited) return { type: "mathBlock", raw: delimited[0], text: delimited[1] ?? delimited[2], display: true };
        const environment = /^ {0,3}(\\begin\{([A-Za-z*]+)\}[\s\S]+?\\end\{\2\})(?:[ \t]*\n+|[ \t]*$)/.exec(source);
        if (environment) return { type: "mathBlock", raw: environment[0], text: environment[1], display: true };
      },
      renderer(token) {
        return renderFormula(token.text, true);
      }
    };
    mathInline = {
      name: "mathInline",
      level: "inline",
      start(source) {
        const positions = [source.indexOf("$$"), source.indexOf("\\["), source.indexOf("\\("), source.indexOf("$")].filter((position) => position >= 0);
        return positions.length ? Math.min(...positions) : void 0;
      },
      tokenizer(source) {
        const displayDollar = /^\$\$([^\n]+?)\$\$/.exec(source);
        if (displayDollar) return { type: "mathInline", raw: displayDollar[0], text: displayDollar[1], display: true };
        const displayBracket = /^\\\[([\s\S]+?)\\\]/.exec(source);
        if (displayBracket) return { type: "mathInline", raw: displayBracket[0], text: displayBracket[1], display: true };
        const inlineBracket = /^\\\(([^\n]+?)\\\)/.exec(source);
        if (inlineBracket) return { type: "mathInline", raw: inlineBracket[0], text: inlineBracket[1], display: false };
        const inlineDollar = /^\$(?!\$)((?:\\.|[^$\n])+?)\$(?!\$)/.exec(source);
        if (inlineDollar) return { type: "mathInline", raw: inlineDollar[0], text: inlineDollar[1], display: false };
      },
      renderer(token) {
        return renderFormula(token.text, token.display);
      }
    };
    markdownParser = new B({
      breaks: true,
      extensions: [mathBlock, mathInline],
      gfm: true
    });
  }
});

// public/math-layout.js
var math_layout_exports = {};
__export(math_layout_exports, {
  fitMathDisplays: () => fitMathDisplays,
  scheduleMathDisplayLayout: () => scheduleMathDisplayLayout
});
function fitMathDisplays(container) {
  if (!container?.querySelectorAll) return;
  container.querySelectorAll(".math-display").forEach((display) => {
    const scroller = display.querySelector?.(":scope > .math-scroll") || display;
    scroller.style.minHeight = "";
    scroller.style.paddingTop = "";
    scroller.style.paddingBottom = "";
    const scrollerRect = scroller.getBoundingClientRect?.() || {};
    const computed = scroller.ownerDocument?.defaultView?.getComputedStyle?.(scroller);
    const basePaddingTop = Number.parseFloat(computed?.paddingTop || "0") || 0;
    const basePaddingBottom = Number.parseFloat(computed?.paddingBottom || "0") || 0;
    const katexHtml = scroller.querySelector?.(
      ":scope > .katex-display > .katex > .katex-html, .katex-html"
    ) || null;
    let formulaTop = null;
    let formulaBottom = null;
    if (katexHtml?.getBoundingClientRect) {
      const elements = [katexHtml, ...katexHtml.querySelectorAll?.("*") || []];
      elements.forEach((element) => {
        if (element.matches?.(".strut, .pstrut, .vlist-s") || element.closest?.("svg")) return;
        const rect = element.getBoundingClientRect?.();
        if (!rect || !Number.isFinite(rect.top) || !Number.isFinite(rect.bottom) || rect.height <= 0) return;
        const style = element.ownerDocument?.defaultView?.getComputedStyle?.(element);
        if (style?.display === "none" || style?.visibility === "hidden" || style?.opacity === "0") return;
        formulaTop = formulaTop === null ? rect.top : Math.min(formulaTop, rect.top);
        formulaBottom = formulaBottom === null ? rect.bottom : Math.max(formulaBottom, rect.bottom);
      });
    }
    const topOverflow = formulaTop === null || !Number.isFinite(scrollerRect.top) ? 0 : Math.max(0, scrollerRect.top - formulaTop);
    const visualBottom = formulaBottom === null || !Number.isFinite(scrollerRect.bottom) ? 0 : Math.max(0, formulaBottom - scrollerRect.bottom);
    const scrollOverflow = Math.max(0, (scroller.scrollHeight || 0) - (scroller.clientHeight || 0));
    const bottomOverflow = Math.max(scrollOverflow, visualBottom);
    if (formulaTop === null && display.querySelectorAll) {
      const descendants = display.querySelectorAll(".katex-html, .katex-html *") || [];
      let fallbackTop = scrollerRect.top ?? 0;
      let fallbackBottom = scrollerRect.bottom ?? scrollerRect.height ?? 0;
      descendants.forEach((element) => {
        if (element.closest?.("svg")) return;
        const rect = element.getBoundingClientRect?.();
        if (!rect || !Number.isFinite(rect.bottom)) return;
        if (Number.isFinite(rect.top)) fallbackTop = Math.min(fallbackTop, rect.top);
        fallbackBottom = Math.max(fallbackBottom, rect.bottom);
      });
      const fallbackTopOverflow = Math.max(0, (scrollerRect.top ?? 0) - fallbackTop);
      const fallbackBottomOverflow = Math.max(
        scrollOverflow,
        fallbackBottom - (scrollerRect.bottom ?? scrollerRect.height ?? 0)
      );
      if (fallbackTopOverflow > 0) scroller.style.paddingTop = `${Math.ceil(basePaddingTop + fallbackTopOverflow)}px`;
      if (fallbackBottomOverflow > 0) scroller.style.paddingBottom = `${Math.ceil(basePaddingBottom + fallbackBottomOverflow)}px`;
      if (fallbackTopOverflow > 0 || fallbackBottomOverflow > 0) {
        scroller.style.minHeight = `${Math.ceil((scrollerRect.height || 0) + fallbackTopOverflow + fallbackBottomOverflow)}px`;
      }
      return;
    }
    if (topOverflow > 0) scroller.style.paddingTop = `${Math.ceil(basePaddingTop + topOverflow)}px`;
    if (bottomOverflow > 0) scroller.style.paddingBottom = `${Math.ceil(basePaddingBottom + bottomOverflow)}px`;
    if (topOverflow > 0 || bottomOverflow > 0) {
      scroller.style.minHeight = `${Math.ceil((scrollerRect.height || 0) + topOverflow + bottomOverflow)}px`;
    }
  });
}
function scheduleMathDisplayLayout(container) {
  const document2 = container?.ownerDocument;
  const view = document2?.defaultView;
  if (!document2 || !view) return;
  const fit = () => {
    if (container.isConnected) fitMathDisplays(container);
  };
  view.requestAnimationFrame(() => {
    fit();
    view.requestAnimationFrame(fit);
  });
  document2.fonts?.ready.then(fit).catch(() => {
  });
  const katexStylesheet = document2.querySelector?.("link[data-apicheck-katex]");
  if (katexStylesheet && !katexStylesheet.sheet) {
    katexStylesheet.addEventListener?.("load", fit, { once: true });
  }
}
var init_math_layout = __esm({
  "public/math-layout.js"() {
    "use strict";
  }
});

// public/usage-metrics.js
var MILLION = 1e6;
var USAGE_FIELDS = ["inputTokens", "outputTokens", "totalTokens", "cachedInputTokens", "reasoningTokens"];
var DECIMAL = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
function record(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function own(value, key2) {
  const source = record(value);
  return Object.hasOwn(source, key2) ? source[key2] : void 0;
}
function price(value) {
  const number = typeof value === "string" && DECIMAL.test(value.trim()) ? Number(value.trim()) : value;
  return typeof number === "number" && Number.isFinite(number) && number >= 0 && number <= MILLION ? number === 0 ? 0 : number : null;
}
function count(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value === 0 ? 0 : value : null;
}
function counter(...values) {
  const present = values.filter((value) => value !== null && value !== void 0);
  if (!present.length) return null;
  const first = count(present[0]);
  return first !== null && present.every((value) => count(value) === first) ? first : null;
}
function normalizePricing(value) {
  return Object.fromEntries(["input", "output", "cachedInput"].map((key2) => [key2, price(own(value, key2))]));
}
function readUsage(usage = {}) {
  const inputTokens = counter(own(usage, "inputTokens"), own(usage, "input_tokens"), own(usage, "prompt_tokens"));
  const outputTokens = counter(own(usage, "outputTokens"), own(usage, "output_tokens"), own(usage, "completion_tokens"));
  const totalTokens = counter(own(usage, "totalTokens"), own(usage, "total_tokens"));
  let cachedInputTokens = counter(
    own(usage, "cachedInputTokens"),
    own(own(usage, "input_tokens_details"), "cached_tokens"),
    own(own(usage, "prompt_tokens_details"), "cached_tokens")
  );
  let reasoningTokens = counter(
    own(usage, "reasoningTokens"),
    own(own(usage, "output_tokens_details"), "reasoning_tokens"),
    own(own(usage, "completion_tokens_details"), "reasoning_tokens")
  );
  if (cachedInputTokens !== null && inputTokens !== null && cachedInputTokens > inputTokens) cachedInputTokens = null;
  if (reasoningTokens !== null && outputTokens !== null && reasoningTokens > outputTokens) reasoningTokens = null;
  return { inputTokens, outputTokens, totalTokens, cachedInputTokens, reasoningTokens };
}
function estimateCost(usage, pricing) {
  const { inputTokens, outputTokens, cachedInputTokens } = readUsage(usage);
  const rates = normalizePricing(pricing);
  const cachedPriceKnown = rates.cachedInput !== null;
  if (inputTokens === null || outputTokens === null || rates.input === null || rates.output === null) {
    return { usd: null, savingsUsd: null, complete: false, cachedPriceKnown };
  }
  const baseline = (inputTokens * rates.input + outputTokens * rates.output) / MILLION;
  const hasCachedInput = cachedInputTokens !== null && cachedInputTokens > 0;
  const savingsUsd = cachedInputTokens === 0 ? 0 : hasCachedInput && cachedPriceKnown ? cachedInputTokens * (rates.input - rates.cachedInput) / MILLION : null;
  const usd = hasCachedInput && cachedPriceKnown ? ((inputTokens - cachedInputTokens) * rates.input + cachedInputTokens * rates.cachedInput + outputTokens * rates.output) / MILLION : baseline;
  const cacheSplitKnown = cachedInputTokens === null ? inputTokens === 0 || cachedPriceKnown && rates.cachedInput === rates.input : cachedInputTokens === 0 || cachedPriceKnown;
  const complete = cacheSplitKnown && (!Object.hasOwn(record(usage), "cacheCreationInputTokens") || own(usage, "cacheCreationInputTokens") === 0);
  return { usd, savingsUsd, complete, cachedPriceKnown };
}
function accumulator(integer = false) {
  return { value: 0, known: 0, overflow: false, integer };
}
function add(sum, value) {
  if (value === null) return;
  sum.known += 1;
  const next = sum.value + value;
  if (!Number.isFinite(next) || sum.integer && !Number.isSafeInteger(next)) sum.overflow = true;
  else sum.value = next;
}
function total(sum) {
  return sum.known && !sum.overflow ? sum.value : null;
}
function money(value, signed = false) {
  return typeof value === "number" && Number.isFinite(value) && (signed || value >= 0) ? value === 0 ? 0 : value : null;
}
function summarizeUsage(results2) {
  const rows = Array.isArray(results2) ? results2 : [];
  const tokens = Object.fromEntries(USAGE_FIELDS.map((key2) => [key2, accumulator(true)]));
  const cacheInput = accumulator(true);
  const cacheHits = accumulator(true);
  const costs = accumulator();
  const savings = accumulator();
  for (const result of rows) {
    const usage = readUsage(own(result, "usage"));
    for (const key2 of USAGE_FIELDS) add(tokens[key2], usage[key2]);
    if (usage.inputTokens !== null && usage.cachedInputTokens !== null) {
      add(cacheInput, usage.inputTokens);
      add(cacheHits, usage.cachedInputTokens);
    }
    const snapshot = own(result, "cost");
    const usd = money(own(snapshot, "usd"));
    add(costs, usd);
    if (usd !== null) add(savings, money(own(snapshot, "savingsUsd"), true));
  }
  const cacheInputTokens = total(cacheInput);
  const cached = total(cacheHits);
  return {
    results: rows.length,
    ...Object.fromEntries(USAGE_FIELDS.map((key2) => [key2, total(tokens[key2])])),
    cacheInputTokens,
    cacheFraction: cacheInputTokens !== null && cacheInputTokens > 0 && cached !== null ? cached / cacheInputTokens : null,
    usd: total(costs),
    savingsUsd: total(savings),
    coverage: {
      ...Object.fromEntries(USAGE_FIELDS.map((key2) => [key2, tokens[key2].known])),
      cache: cacheInput.known,
      costs: costs.known,
      savings: savings.known
    },
    unknownCosts: rows.length - costs.known
  };
}

// public/svg-output.js
function extractSvgOutput(value) {
  const source = String(value ?? "");
  const start = source.search(/<svg\b/i);
  if (start < 0) return "";
  const tail = source.slice(start);
  const end = tail.match(/<\/svg\s*>/i);
  return end ? tail.slice(0, end.index + end[0].length) : "";
}
function svgImageSource(value) {
  const source = extractSvgOutput(value);
  if (!source) return { src: "", error: "\u5C1A\u672A\u6536\u5230\u5B8C\u6574 SVG" };
  const document2 = new DOMParser().parseFromString(source, "image/svg+xml");
  if (document2.querySelector("parsererror") || document2.documentElement.localName !== "svg") {
    return { src: "", error: "SVG \u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u5C55\u5F00\u6E90\u7801\u68C0\u67E5" };
  }
  const root = document2.documentElement;
  if (!root.hasAttribute("xmlns")) root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const markup = new XMLSerializer().serializeToString(root);
  return { src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`, error: "" };
}
function renderSvgImage(container, value, { label = "\u6A21\u578B\u7ED8\u5236\u7684 SVG", loading = false, emptyStatus = "\u672A\u8FD4\u56DE SVG", onImageError } = {}) {
  const key2 = `${loading}:${emptyStatus}:${value}`;
  if (container.svgRenderKey === key2) return;
  container.svgRenderKey = key2;
  const { src, error } = svgImageSource(value);
  if (!src) {
    const status = document.createElement("p");
    status.className = "svg-preview-status";
    status.textContent = loading ? "\u6B63\u5728\u7ED8\u5236\uFF0C\u6536\u5230\u5B8C\u6574 SVG \u540E\u81EA\u52A8\u663E\u793A\u2026" : String(value || "").trim() ? error : emptyStatus;
    container.replaceChildren(status);
    return;
  }
  const image = document.createElement("img");
  image.alt = label;
  image.addEventListener("error", () => {
    if (image.parentElement !== container) return;
    const status = document.createElement("p");
    status.className = "svg-preview-status";
    status.textContent = "SVG \u65E0\u6CD5\u6E32\u67D3\uFF0C\u8BF7\u5C55\u5F00\u6E90\u7801\u68C0\u67E5";
    container.replaceChildren(status);
    onImageError?.();
  }, { once: true });
  image.src = src;
  container.replaceChildren(image);
}

// public/benchmark.js
var BENCHMARK = Object.freeze({
  id: "candy-pairing-v1",
  name: "\u7CD6\u679C\u914D\u5BF9",
  answer: "21",
  prompt: `\u4E0D\u4F7F\u7528\u4EFB\u4F55\u5916\u90E8\u5DE5\u5177\u56DE\u7B54\u4EE5\u4E0B\u95EE\u9898\uFF1A
\u5728\u4E00\u4E2A\u9ED1\u8272\u7684\u888B\u5B50\u91CC\u653E\u6709\u4E09\u79CD\u53E3\u5473\u7684\u7CD6\u679C\uFF0C\u6BCF\u79CD\u7CD6\u679C\u6709\u4E24\u79CD\u4E0D\u540C\u7684\u5F62\u72B6\uFF08\u5706\u5F62\u548C\u4E94\u89D2\u661F\u5F62\uFF0C\u4E0D\u540C\u7684\u5F62\u72B6\u9760\u624B\u611F\u53EF\u4EE5\u5206\u8FA8\uFF09\u3002\u73B0\u5DF2\u77E5\u4E0D\u540C\u53E3\u5473\u7684\u7CD6\u548C\u4E0D\u540C\u5F62\u72B6\u7684\u6570\u91CF\u7EDF\u8BA1\u5982\u4E0B\u8868\u3002\u53C2\u8D5B\u8005\u9700\u8981\u5728\u6D3B\u52A8\u524D\u51B3\u5B9A\u6478\u51FA\u7684\u7CD6\u679C\u6570\u76EE\uFF0C\u90A3\u4E48\uFF0C\u6700\u5C11\u53D6\u51FA\u591A\u5C11\u4E2A\u7CD6\u679C\u624D\u80FD\u4FDD\u8BC1\u624B\u4E2D\u540C\u65F6\u62E5\u6709\u4E0D\u540C\u5F62\u72B6\u7684\u82F9\u679C\u5473\u548C\u6843\u5B50\u5473\u7684\u7CD6\uFF1F\uFF08\u540C\u65F6\u624B\u4E2D\u6709\u5706\u5F62\u82F9\u679C\u5473\u5339\u914D\u4E94\u89D2\u661F\u6843\u5B50\u5473\u7CD6\u679C\uFF0C\u6216\u8005\u6709\u5706\u5F62\u6843\u5B50\u5473\u5339\u914D\u4E94\u89D2\u661F\u82F9\u679C\u5473\u7CD6\u679C\u90FD\u6EE1\u8DB3\u8981\u6C42\uFF09
           \u82F9\u679C\u5473  \u6843\u5B50\u5473  \u897F\u74DC\u5473
\u5706\u5F62          7      9      8
\u4E94\u89D2\u661F\u5F62      7      6      4
\u76F4\u63A5\u56DE\u7B54\u7B54\u6848\uFF0C\u4E0D\u8981\u5217\u51FA\u5206\u6790\u8FC7\u7A0B\uFF0C\u7B54\u6848\u662F\uFF1A`
});
var MAX_MODELS = 8;
var SVG_BENCHMARK = Object.freeze({
  id: "pelican-bicycle-svg-v1",
  name: "\u9E48\u9E55\u9A91\u81EA\u884C\u8F66",
  answer: null,
  prompt: `\u8BF7\u7528 SVG \u7ED8\u5236\u4E00\u53EA\u6B63\u5728\u9A91\u81EA\u884C\u8F66\u7684\u9E48\u9E55\u3002
\u8981\u6C42\uFF1A\u9E48\u9E55\u5E94\u6709\u660E\u663E\u7684\u957F\u5634\u548C\u5589\u56CA\uFF0C\u8EAB\u4F53\u5750\u5728\u8F66\u5EA7\u4E0A\uFF0C\u7FC5\u8180\u6276\u7740\u8F66\u628A\uFF0C\u811A\u8E29\u8E0F\u677F\uFF1B\u81EA\u884C\u8F66\u5E94\u6709\u4E24\u4E2A\u8F66\u8F6E\u3001\u8F66\u67B6\u3001\u8F66\u628A\u548C\u8E0F\u677F\uFF0C\u6574\u4F53\u59FF\u6001\u81EA\u7136\uFF0C\u6784\u56FE\u5B8C\u6574\u4E14\u7F8E\u89C2\u3002
\u4E0D\u4F7F\u7528\u4EFB\u4F55\u5916\u90E8\u5DE5\u5177\u3002\u4EC5\u8FD4\u56DE\u4E00\u4E2A\u5B8C\u6574\u3001\u53EF\u72EC\u7ACB\u6E32\u67D3\u7684 <svg> \u5143\u7D20\uFF0C\u5305\u542B xmlns \u548C viewBox\u3002\u6240\u6709\u56FE\u5F62\u5747\u4F7F\u7528 SVG \u77E2\u91CF\u5143\u7D20\u7ED8\u5236\uFF0C\u4E0D\u8981\u4F7F\u7528\u5916\u90E8\u8D44\u6E90\u3001\u56FE\u7247\u3001\u811A\u672C\u6216 foreignObject\uFF0C\u4E0D\u8981\u8FD4\u56DE Markdown \u4EE3\u7801\u56F4\u680F\u6216\u89E3\u91CA\u6587\u5B57\u3002`
});
var BENCHMARKS = Object.freeze([BENCHMARK, SVG_BENCHMARK]);
function benchmarkForPrompt(prompt) {
  return BENCHMARKS.find((benchmark) => benchmark.prompt.trim() === String(prompt).trim()) || null;
}
function normalizeAnswer(value) {
  let text2 = String(value ?? "").normalize("NFKC").trim();
  if (text2.includes(BENCHMARK.answer)) return BENCHMARK.answer;
  text2 = text2.replace(/^```(?:text|plaintext)?\s*\n?([\s\S]*?)\n?```$/i, "$1").trim();
  text2 = text2.replace(/\*\*|__/g, "").trim();
  const match = text2.match(/^(?:(?:正确)?答案(?:是|为)?\s*[：:]?\s*)?(?:最少(?:需要)?(?:取出|摸出)?\s*)?(\d+|二十一)(?:\s*(?:个|颗)(?:糖果|糖)?)?\s*[。.!！]?$/u);
  if (!match) return null;
  return match[1] === "\u4E8C\u5341\u4E00" ? "21" : match[1];
}
function judgeResult(result, prompt = BENCHMARK.prompt) {
  if (result?.pending) return { state: "pending", label: "\u5F85\u6D4B\u8BD5" };
  if (result?.loading) return { state: "running", label: "\u6D4B\u8BD5\u4E2D" };
  if (result?.error || result?.notice) return { state: "error", label: "\u672A\u5B8C\u6210" };
  const benchmark = benchmarkForPrompt(prompt);
  if (!benchmark) return { state: "previous", label: "\u5176\u4ED6\u9898\u76EE" };
  if (!String(result?.text ?? "").trim()) return { state: "empty", label: "\u65E0\u7B54\u6848" };
  if (result.conversation === true) return { state: "unscored", label: "\u5BF9\u8BDD\u63A2\u6D4B" };
  if (benchmark.id === SVG_BENCHMARK.id) return { state: "unscored", label: extractSvgOutput(result.text) ? "\u9700\u6838\u5BF9" : "\u65E0\u5B8C\u6574 SVG" };
  const answer = normalizeAnswer(result.text);
  if (answer === BENCHMARK.answer) return { state: "correct", label: "\u6B63\u786E", answer };
  if (answer !== null) return { state: "incorrect", label: "\u9519\u8BEF", answer };
  return { state: "unscored", label: "\u9700\u6838\u5BF9" };
}
function summarizeResults(results2, prompt = BENCHMARK.prompt) {
  const summary = { total: 0, completed: 0, correct: 0, incorrect: 0, errors: 0, unscored: 0 };
  for (const result of results2) {
    const verdict = judgeResult(result, prompt);
    summary.total += 1;
    if (!["pending", "running"].includes(verdict.state)) summary.completed += 1;
    if (verdict.state === "correct") summary.correct += 1;
    if (verdict.state === "incorrect") summary.incorrect += 1;
    if (["error", "empty"].includes(verdict.state)) summary.errors += 1;
    if (["unscored", "previous"].includes(verdict.state)) summary.unscored += 1;
  }
  return summary;
}
function resultTokenCount(usage = {}) {
  const total2 = usage.total_tokens ?? usage.totalTokens;
  if (Number.isFinite(total2) && total2 >= 0) return total2;
  const input = usage.input_tokens ?? usage.prompt_tokens ?? usage.inputTokens;
  const output = usage.output_tokens ?? usage.completion_tokens ?? usage.outputTokens;
  if (Number.isFinite(input) && Number.isFinite(output) && input >= 0 && output >= 0) return input + output;
  return null;
}
function normalizeSavedConfigs(value) {
  if (!Array.isArray(value)) return [];
  const usedIds = /* @__PURE__ */ new Set();
  const wires = /* @__PURE__ */ new Set(["auto", "responses", "chat-completions", "anthropic", "gemini"]);
  const efforts2 = /* @__PURE__ */ new Set(["default", "none", "low", "medium", "high", "xhigh"]);
  return value.flatMap((config) => {
    if (!config || typeof config !== "object" || !String(config.id || "").trim()) return [];
    const id = String(config.id).slice(0, 80);
    if (usedIds.has(id)) return [];
    usedIds.add(id);
    const temperature = config.temperature === "" || config.temperature == null ? null : Number(config.temperature);
    return [{
      id,
      name: String(config.name || "\u672A\u547D\u540D\u6A21\u578B").slice(0, 80),
      baseUrl: String(config.baseUrl || ""),
      apiKey: String(config.apiKey || ""),
      model: String(config.model || ""),
      wire: wires.has(config.wire) ? config.wire : "auto",
      reasoningEffort: efforts2.has(config.reasoningEffort) ? config.reasoningEffort : "default",
      temperature: Number.isFinite(temperature) && temperature >= 0 && temperature <= 2 ? temperature : null,
      pricing: normalizePricing(config.pricing)
    }];
  });
}
function createBenchmarkExport(results2, prompt = BENCHMARK.prompt, generatedAt = (/* @__PURE__ */ new Date()).toISOString()) {
  const benchmark = benchmarkForPrompt(prompt);
  return {
    benchmark: benchmark?.id ?? null,
    expectedAnswer: benchmark?.answer ?? null,
    prompt,
    generatedAt,
    results: results2.map((result) => ({
      id: result.id,
      name: result.name,
      model: result.model,
      text: result.text || "",
      reasoningText: result.reasoningText || result.thinking || "",
      usage: result.usage || {},
      wire: result.wire || null,
      firstTokenMs: Number.isFinite(result.firstTokenMs) && result.firstTokenMs >= 0 ? result.firstTokenMs : null,
      totalMs: result.totalMs || 0,
      error: result.error || null,
      notice: result.notice || null,
      pricing: normalizePricing(result.pricing),
      cost: result.cost ? { usd: result.cost.usd ?? null, savingsUsd: result.cost.savingsUsd ?? null, complete: result.cost.complete === true, cachedPriceKnown: result.cost.cachedPriceKnown === true } : null,
      cacheProbe: result.cacheProbe === true,
      conversation: result.conversation === true,
      round: Number.isInteger(result.round) ? result.round : null,
      experimentId: typeof result.experimentId === "string" ? result.experimentId : null,
      verdict: judgeResult(result, prompt).state
    }))
  };
}

// public/ndjson.js
async function readComparisonStream(response, onEvent, { isActive = () => true, signal } = {}) {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${response.status}`);
  }
  if (!response.body) throw new Error("\u670D\u52A1\u5668\u6CA1\u6709\u8FD4\u56DE\u6570\u636E\u6D41");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let complete = false;
  const cancelled = () => signal?.aborted || !isActive();
  const consume = (line) => {
    if (!line.trim() || cancelled()) return;
    const event = JSON.parse(line);
    if (!event || typeof event !== "object" || Array.isArray(event)) throw new Error("\u670D\u52A1\u5668\u8FD4\u56DE\u4E86\u65E0\u6548\u7684\u6D41\u4E8B\u4EF6");
    if (event.type === "error") throw new Error(String(event.message || "\u6D4B\u8BD5\u5931\u8D25"));
    if (event.type === "complete") complete = true;
    onEvent(event);
  };
  const abort = () => {
    void reader.cancel().catch(() => {
    });
  };
  signal?.addEventListener("abort", abort, { once: true });
  try {
    while (!cancelled()) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const line of lines) consume(line);
      if (buffer.length > 4 * 1024 * 1024) throw new Error("\u670D\u52A1\u5668\u6D41\u4E8B\u4EF6\u8FC7\u5927");
    }
    if (cancelled()) return false;
    buffer += decoder.decode();
    if (buffer.trim()) consume(buffer);
    if (!complete) throw new Error("\u672A\u6536\u5230\u5B8C\u6210\u4FE1\u53F7\uFF0C\u5DF2\u4FDD\u7559\u6536\u5230\u7684\u5185\u5BB9");
    return true;
  } finally {
    signal?.removeEventListener("abort", abort);
    await reader.cancel().catch(() => {
    });
    reader.releaseLock();
  }
}

// public/result-state.js
var RESULT_SNAPSHOT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1e3;
var USAGE_KEYS = [
  "prompt_tokens",
  "completion_tokens",
  "total_tokens",
  "input_tokens",
  "output_tokens",
  "inputTokens",
  "outputTokens",
  "totalTokens",
  "cachedInputTokens",
  "reasoningTokens"
];
function cleanUsage(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const usage = readUsage(value);
  const clean = Object.fromEntries(USAGE_KEYS.filter((key2) => Number.isSafeInteger(value[key2]) && value[key2] >= 0).map((key2) => [key2, value[key2]]));
  const aliases = { inputTokens: ["inputTokens", "input_tokens", "prompt_tokens"], outputTokens: ["outputTokens", "output_tokens", "completion_tokens"], totalTokens: ["totalTokens", "total_tokens"], cachedInputTokens: ["cachedInputTokens"], reasoningTokens: ["reasoningTokens"] };
  for (const [key2, names] of Object.entries(aliases)) {
    if (usage[key2] === null) names.forEach((name) => {
      delete clean[name];
    });
    else if (!["inputTokens", "outputTokens", "totalTokens"].includes(key2)) clean[key2] = usage[key2];
  }
  if (Object.hasOwn(value, "cacheCreationInputTokens")) {
    clean.cacheCreationInputTokens = Number.isSafeInteger(value.cacheCreationInputTokens) && value.cacheCreationInputTokens >= 0 ? value.cacheCreationInputTokens : null;
  }
  return clean;
}
function cleanResult(value) {
  if (!value || typeof value !== "object" || !String(value.id || "").trim()) return null;
  const result = {
    id: String(value.id),
    name: String(value.name || "\u672A\u547D\u540D\u914D\u7F6E"),
    model: String(value.model || "\u672A\u77E5\u6A21\u578B"),
    text: String(value.text || ""),
    reasoningText: String(value.reasoningText || value.thinking || ""),
    thinking: String(value.thinking || value.reasoningText || ""),
    usage: cleanUsage(value.usage),
    wire: typeof value.wire === "string" ? value.wire : null,
    firstTokenMs: Number.isFinite(value.firstTokenMs) && value.firstTokenMs >= 0 ? Math.round(value.firstTokenMs) : null,
    totalMs: Number.isFinite(value.totalMs) ? Math.max(0, Math.round(value.totalMs)) : 0,
    loading: Boolean(value.loading),
    pending: Boolean(value.pending) && !Boolean(value.loading),
    best: Boolean(value.best)
  };
  if (typeof value.error === "string" && value.error) result.error = value.error;
  if (typeof value.notice === "string" && value.notice) result.notice = value.notice;
  if (value.pricing) result.pricing = normalizePricing(value.pricing);
  if (value.cost && typeof value.cost === "object") result.cost = {
    usd: Number.isFinite(value.cost.usd) && value.cost.usd >= 0 ? value.cost.usd : null,
    savingsUsd: Number.isFinite(value.cost.savingsUsd) ? value.cost.savingsUsd : null,
    complete: value.cost.complete === true && Number.isFinite(value.cost.usd) && value.cost.usd >= 0,
    cachedPriceKnown: value.cost.cachedPriceKnown === true
  };
  if (typeof value.measurementId === "string") result.measurementId = value.measurementId.slice(0, 100);
  if (typeof value.experimentId === "string" && /^[a-zA-Z0-9-]{1,100}$/.test(value.experimentId)) result.experimentId = value.experimentId;
  if (value.cacheProbe === true) result.cacheProbe = true;
  if (value.conversation === true) result.conversation = true;
  if (Number.isInteger(value.round) && value.round >= 1 && value.round <= 10) result.round = value.round;
  return result;
}
function createResultSnapshot({ prompt = "", results: results2 = [], savedAt = Date.now() } = {}) {
  const cleanResults = (Array.isArray(results2) ? results2 : []).slice(0, 8).map(cleanResult).filter(Boolean);
  if (!cleanResults.length) return null;
  return {
    version: 1,
    savedAt,
    prompt: String(prompt),
    results: cleanResults
  };
}
function restoreResultSnapshot(value, {
  now = Date.now(),
  maxAgeMs = RESULT_SNAPSHOT_MAX_AGE_MS,
  allowedIds = null
} = {}) {
  let snapshot = value;
  if (typeof snapshot === "string") {
    try {
      snapshot = JSON.parse(snapshot);
    } catch {
      return null;
    }
  }
  if (!snapshot || snapshot.version !== 1 || !Number.isFinite(snapshot.savedAt)) return null;
  if (snapshot.savedAt > now + 6e4 || now - snapshot.savedAt > maxAgeMs) return null;
  let interrupted = false;
  const allowed = allowedIds instanceof Set ? allowedIds : null;
  const results2 = (Array.isArray(snapshot.results) ? snapshot.results : []).map(cleanResult).filter(Boolean).filter((result) => !allowed || allowed.has(result.id)).map((result) => {
    if (!result.loading) return result;
    interrupted = true;
    const hasPartialOutput = Boolean(result.text || result.reasoningText);
    return {
      ...result,
      loading: false,
      error: hasPartialOutput ? void 0 : "\u4E0A\u6B21\u8FD0\u884C\u5728\u9875\u9762\u5173\u95ED\u524D\u5C1A\u672A\u5B8C\u6210\u3002",
      notice: hasPartialOutput ? "\u4E0A\u6B21\u8FD0\u884C\u5728\u9875\u9762\u5173\u95ED\u524D\u4E2D\u65AD\uFF0C\u5DF2\u6062\u590D\u5F53\u65F6\u6536\u5230\u7684\u5185\u5BB9\u3002" : void 0
    };
  });
  if (!results2.length) return null;
  return { savedAt: snapshot.savedAt, prompt: String(snapshot.prompt || ""), results: results2, interrupted };
}
function settleInterruptedResult(result, message2) {
  if (!result?.loading) return result;
  const hasPartialOutput = Boolean(result.text || result.reasoningText || result.thinking);
  const status = String(message2 || "\u8FD0\u884C\u5DF2\u4E2D\u65AD").trim();
  const sentence = /[。！？.!?]$/.test(status) ? status : `${status}\u3002`;
  return {
    ...result,
    loading: false,
    error: hasPartialOutput ? void 0 : status,
    notice: hasPartialOutput ? `${sentence}\u5DF2\u6536\u5230\u7684\u7B54\u6848\u548C\u601D\u8003\u5185\u5BB9\u5DF2\u4FDD\u7559\u3002` : void 0
  };
}

// public/run-coordinator.js
function createRunCoordinator() {
  let batchRun = null;
  const singleRuns = /* @__PURE__ */ new Map();
  function isActive(run) {
    if (!run) return false;
    return run.kind === "batch" ? batchRun === run : singleRuns.get(run.targetId) === run;
  }
  return {
    startBatch(controller, startedAt = Date.now()) {
      if (batchRun || singleRuns.size) return null;
      batchRun = { kind: "batch", controller, startedAt, shadowedIds: /* @__PURE__ */ new Set() };
      return batchRun;
    },
    startSingle(targetId, controller, startedAt = Date.now()) {
      if (!targetId || singleRuns.has(targetId)) return null;
      const run = { kind: "single", targetId, controller, startedAt };
      singleRuns.set(targetId, run);
      batchRun?.shadowedIds.add(targetId);
      return run;
    },
    isActive,
    acceptsResult(run, resultId) {
      if (!isActive(run)) return false;
      if (run.kind === "single") return run.targetId === resultId;
      return !run.shadowedIds.has(resultId);
    },
    finish(run) {
      if (!isActive(run)) return false;
      if (run.kind === "batch") batchRun = null;
      else singleRuns.delete(run.targetId);
      return true;
    },
    stopAll() {
      const runs = batchRun ? [batchRun, ...singleRuns.values()] : [...singleRuns.values()];
      batchRun = null;
      singleRuns.clear();
      return runs;
    },
    hasActive() {
      return Boolean(batchRun || singleRuns.size);
    },
    hasBatch() {
      return Boolean(batchRun);
    },
    singleCount() {
      return singleRuns.size;
    },
    getSingle(targetId) {
      return singleRuns.get(targetId) || null;
    },
    startedAtFor(resultId) {
      return singleRuns.get(resultId)?.startedAt ?? (batchRun && !batchRun.shadowedIds.has(resultId) ? batchRun.startedAt : 0);
    }
  };
}

// public/render-batcher.js
function createRenderBatcher(render3, options = {}) {
  const delay = options.delay ?? 80;
  const schedule = options.schedule ?? ((callback, milliseconds) => setTimeout(callback, milliseconds));
  const cancel = options.cancel ?? ((timer2) => clearTimeout(timer2));
  const pendingIds = /* @__PURE__ */ new Set();
  let timer = null;
  const drain = () => {
    timer = null;
    if (!pendingIds.size) return;
    const ids = [...pendingIds];
    pendingIds.clear();
    render3(ids);
  };
  return {
    queue(id) {
      if (id === null || id === void 0) return;
      pendingIds.add(id);
      if (timer === null) timer = schedule(drain, delay);
    },
    flush() {
      if (timer !== null) cancel(timer);
      drain();
    },
    clear() {
      if (timer !== null) cancel(timer);
      timer = null;
      pendingIds.clear();
    }
  };
}

// public/selection-state.js
function limitSelectedIds(configs2, selectedIds, maxCount = 8) {
  const limit = Number.isFinite(maxCount) ? Math.max(0, Math.floor(maxCount)) : Infinity;
  const selected2 = selectedIds instanceof Set ? selectedIds : new Set(selectedIds || []);
  return new Set(configs2.filter((config) => selected2.has(config.id)).slice(0, limit).map((config) => config.id));
}

// public/batch-config.js
var BATCH_FIELDS = ["model", "reasoningEffort", "temperature", "wire"];
function applyBatchConfigUpdates(configs2, selectedIds, updates) {
  const selected2 = selectedIds instanceof Set ? selectedIds : new Set(selectedIds || []);
  return configs2.map((config) => {
    if (!selected2.has(config.id)) return config;
    let changed = false;
    const next = { ...config };
    BATCH_FIELDS.forEach((field) => {
      if (!Object.prototype.hasOwnProperty.call(updates, field) || next[field] === updates[field]) return;
      next[field] = updates[field];
      changed = true;
    });
    return changed ? next : config;
  });
}

// public/model-issue.js
function modelIssue(error) {
  if (typeof error !== "string") return null;
  if (/^HTTP 403:.*\bonly serves official Claude Code CLI requests\b/i.test(error)) {
    return { label: "\u6E20\u9053\u4EC5\u652F\u6301 Claude Code CLI", hint: "\u53EF\u590D\u5236\u9898\u76EE\u5230\u5B98\u65B9 Claude Code CLI \u4E2D\u8FD0\u884C\uFF0C\u6216\u6362\u7528\u670D\u52A1\u5546\u63D0\u4F9B\u7684\u652F\u6301 API \u8C03\u7528\u7684\u6E20\u9053\u3002", lookup: false, copyPrompt: true };
  }
  if (/^HTTP (400|404|503):.*(?:unknown provider for model|no (?:available )?(?:provider|channel) for model)/i.test(error)) {
    return { label: "\u4E0A\u6E38\u65E0\u6CD5\u8DEF\u7531\u6B64\u6A21\u578B", hint: "\u670D\u52A1\u5546\u6CA1\u6709\u4E3A\u8FD9\u4E2A\u6A21\u578B\u5339\u914D\u5230\u751F\u6210\u670D\u52A1\u3002\u5373\u4F7F\u76EE\u5F55\u5217\u51FA\u4E86\u5B83\uFF0C\u4E5F\u53EF\u80FD\u6682\u65F6\u4E0D\u53EF\u7528\u3002\u53EF\u9009\u62E9\u5176\u4ED6\u6A21\u578B\uFF0C\u6216\u8054\u7CFB\u670D\u52A1\u5546\u6838\u5BF9\u8DEF\u7531\u3002", lookup: true };
  }
  if (/^HTTP (400|403|404):.*(?:model\b.*(?:not supported|not found|does not exist|not available)|model_not_found|unsupported model)/i.test(error)) {
    return { label: "\u6A21\u578B\u4E0D\u53EF\u7528", hint: "\u5F53\u524D\u8D26\u53F7\u65E0\u6CD5\u4F7F\u7528\u8FD9\u4E2A\u6A21\u578B ID\u3002\u8BF7\u62C9\u53D6\u6A21\u578B\uFF0C\u6838\u5BF9\u5B8C\u6574\u540D\u79F0\u548C\u540E\u7F00\uFF0C\u518D\u4FDD\u5B58\u91CD\u6D4B\u3002", lookup: true };
  }
  if (/^HTTP 429:/.test(error)) return { label: "\u4E0A\u6E38\u9650\u6D41\u6216\u989D\u5EA6\u4E0D\u8DB3", hint: "\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF1B\u82E5\u6301\u7EED\u51FA\u73B0\uFF0C\u8BF7\u6838\u5BF9\u670D\u52A1\u5546\u7684\u9650\u989D\u6216\u4F59\u989D\u3002", lookup: false };
  return null;
}

// public/duration.js
function formatDuration(milliseconds) {
  const value = Number(milliseconds);
  const ms = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  if (ms < 1e3) return ms === 0 ? "0\u79D2" : "\u4E0D\u52301\u79D2";
  const seconds = Math.floor(ms / 1e3);
  if (seconds < 60) return `${seconds}\u79D2`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) return remainingSeconds ? `${minutes}\u5206\u949F${remainingSeconds}\u79D2` : `${minutes}\u5206\u949F`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours}\u5C0F\u65F6${remainingMinutes}\u5206\u949F` : `${hours}\u5C0F\u65F6`;
}
function formatFirstTokenDelay(milliseconds) {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) return "\u2014";
  const ms = Math.round(milliseconds);
  return ms < 1e3 ? `${ms} ms` : `${(ms / 1e3).toFixed(2)} s`;
}

// public/markdown-runtime.js
var KATEX_STYLESHEET_URL = new URL("./vendor/katex/katex.min.css", import.meta.url).href;
function ensureKatexStylesheet(document2) {
  if (!document2?.head || !document2.createElement) return null;
  const existing = document2.querySelector?.("link[data-apicheck-katex]");
  if (existing) return existing;
  const stylesheet = document2.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = KATEX_STYLESHEET_URL;
  stylesheet.dataset.apicheckKatex = "";
  document2.head.append(stylesheet);
  return stylesheet;
}
function createMarkdownRuntimeLoader(importRuntime = async () => {
  const [markdown, layout] = await Promise.all([
    Promise.resolve().then(() => (init_markdown(), markdown_exports)),
    Promise.resolve().then(() => (init_math_layout(), math_layout_exports))
  ]);
  return {
    renderMarkdown: markdown.renderMarkdown,
    scheduleMathDisplayLayout: layout.scheduleMathDisplayLayout
  };
}) {
  let runtimePromise;
  return (document2) => {
    ensureKatexStylesheet(document2);
    runtimePromise ||= importRuntime();
    return runtimePromise;
  };
}
var loadMarkdownRuntime = createMarkdownRuntimeLoader();
async function renderMarkdownInto(container, value, loader = loadMarkdownRuntime) {
  const source = String(value ?? "");
  const renderToken = {};
  container.__apicheckMarkdownRender = renderToken;
  container.textContent = source;
  container.classList?.add("markdown-pending");
  try {
    const runtime = await loader(container.ownerDocument);
    if (container.__apicheckMarkdownRender !== renderToken || !container.isConnected) return false;
    container.innerHTML = runtime.renderMarkdown(source);
    container.classList?.remove("markdown-pending");
    runtime.scheduleMathDisplayLayout(container);
    return true;
  } catch {
    if (container.__apicheckMarkdownRender === renderToken) container.classList?.remove("markdown-pending");
    return false;
  }
}

// public/answer-history.js
var HISTORY_VERSION = 1;
var HISTORY_LIMIT = 50;
var HISTORY_WINDOW = 5;
var HISTORY_STATES = Object.freeze(["correct", "incorrect", "unscored", "error", "empty"]);
var HISTORY_LABELS = Object.freeze({ correct: "\u6B63\u786E", incorrect: "\u9519\u8BEF", unscored: "\u9700\u6838\u5BF9", error: "\u672A\u5B8C\u6210", empty: "\u65E0\u7B54\u6848" });
var STATE_SET = new Set(HISTORY_STATES);
var EXCERPT_LENGTH = 24;
var NOTE_LENGTH = 80;
var DAY_MS = 864e5;
function historyHost(baseUrl) {
  try {
    return new URL(String(baseUrl ?? "")).host;
  } catch {
    return "";
  }
}
function excerpt(text2, length = EXCERPT_LENGTH) {
  const characters = Array.from(String(text2 ?? "").replace(/\s+/g, " ").trim());
  if (!characters.length) return null;
  return characters.length > length ? `${characters.slice(0, length - 1).join("")}\u2026` : characters.join("");
}
function cleanEntry(value) {
  if (!value || typeof value !== "object") return null;
  const at = Number(value.at);
  if (!Number.isFinite(at) || at <= 0 || !STATE_SET.has(value.state)) return null;
  const totalMs = Number(value.totalMs);
  const accepted = (!value.benchmark || value.benchmark === BENCHMARK.id) && value.conversation !== true && ["unscored", "incorrect"].includes(value.state) && typeof value.answer === "string" && normalizeAnswer(value.answer) === BENCHMARK.answer;
  return {
    at: Math.round(at),
    state: accepted ? "correct" : value.state,
    answer: typeof value.answer === "string" ? excerpt(value.answer, 40) : null,
    note: typeof value.note === "string" ? excerpt(value.note, NOTE_LENGTH) : null,
    totalMs: value.totalMs != null && Number.isFinite(totalMs) ? Math.max(0, Math.round(totalMs)) : null,
    model: String(value.model ?? "").slice(0, 160),
    effort: String(value.effort || "default").slice(0, 20),
    host: String(value.host ?? "").slice(0, 255),
    cacheProbe: value.cacheProbe === true,
    ...typeof value.benchmark === "string" ? { benchmark: value.benchmark } : {},
    ...value.conversation === true ? { conversation: true } : {}
  };
}
function ownEntries(models, id) {
  return models && Object.hasOwn(models, id) && Array.isArray(models[id]) ? models[id] : [];
}
function normalizeHistory(value, allowedIds = null) {
  const source = value && typeof value === "object" && value.version === HISTORY_VERSION && value.models && typeof value.models === "object" && !Array.isArray(value.models) ? value.models : {};
  const allowed = allowedIds instanceof Set ? allowedIds : null;
  const models = Object.fromEntries(Object.keys(source).flatMap((id) => {
    if (allowed && !allowed.has(id)) return [];
    const entries = ownEntries(source, id).map(cleanEntry).filter(Boolean).sort((a, b2) => a.at - b2.at).slice(-HISTORY_LIMIT);
    return entries.length ? [[id, entries]] : [];
  }));
  return { version: HISTORY_VERSION, models };
}
function appendHistoryEntry(history, configId, entry, limit = HISTORY_LIMIT) {
  const base = normalizeHistory(history);
  const clean = cleanEntry(entry);
  const id = String(configId ?? "");
  if (!clean || !id) return base;
  const entries = [...ownEntries(base.models, id), clean].slice(-Math.max(1, Math.floor(limit)));
  return { version: HISTORY_VERSION, models: { ...base.models, [id]: entries } };
}
function createHistoryEntry(result, config, { at = Date.now(), prompt = BENCHMARK.prompt } = {}) {
  if (!result || !config?.id) return null;
  const verdict = judgeResult(result, prompt);
  if (!STATE_SET.has(verdict.state)) return null;
  return cleanEntry({
    at,
    ...benchmarkForPrompt(prompt)?.id !== BENCHMARK.id ? { benchmark: benchmarkForPrompt(prompt)?.id } : {},
    state: verdict.state,
    answer: verdict.answer ?? (verdict.state === "unscored" ? excerpt(result.text) : null),
    note: verdict.state === "error" ? excerpt(result.error || result.notice, NOTE_LENGTH) : null,
    totalMs: result.totalMs,
    model: config.model,
    effort: config.reasoningEffort,
    host: historyHost(config.baseUrl),
    cacheProbe: result.cacheProbe,
    conversation: result.conversation
  });
}
function seedHistory(results2, configs2, { at = Date.now(), prompt = BENCHMARK.prompt } = {}) {
  const byId = new Map((Array.isArray(configs2) ? configs2 : []).map((config) => [config.id, config]));
  let history = normalizeHistory(null);
  for (const result of Array.isArray(results2) ? results2 : []) {
    const config = byId.get(result?.id);
    if (!config || result.loading || result.pending || result.error || result.notice) continue;
    const entry = createHistoryEntry(result, config, { at, prompt });
    if (entry && entry.state !== "error") history = appendHistoryEntry(history, config.id, entry);
  }
  return history;
}
function entriesFor(history, config, { cacheProbe = false, conversation = false, benchmark = BENCHMARK.id } = {}) {
  if (!config?.id) return [];
  const model = String(config.model ?? "");
  const effort = String(config.reasoningEffort || "default");
  const host = historyHost(config.baseUrl);
  return ownEntries(history?.models, config.id).filter((entry) => (entry.benchmark || BENCHMARK.id) === benchmark && entry.model === model && entry.effort === effort && entry.host === host && entry.cacheProbe === true === (cacheProbe === true) && entry.conversation === true === (conversation === true)).slice(-HISTORY_WINDOW);
}
function summarizeHistory(entries = []) {
  const summary = { total: 0, passed: 0, failed: 0, review: 0, incomplete: 0 };
  for (const entry of entries.slice(-HISTORY_WINDOW)) {
    summary.total += 1;
    if (entry.state === "correct") summary.passed += 1;
    else if (entry.state === "incorrect") summary.failed += 1;
    else if (entry.state === "unscored") summary.review += 1;
    else summary.incomplete += 1;
  }
  return summary;
}
function timingSeries(entries = [], limit = HISTORY_WINDOW) {
  const recent = (Array.isArray(entries) ? entries : []).slice(-HISTORY_WINDOW);
  const points = recent.slice(-Math.max(1, Math.floor(limit))).filter((entry) => Number.isFinite(entry?.totalMs) && entry.totalMs >= 0 && entry.state !== "error" && entry.state !== "empty");
  const total2 = points.reduce((sum, entry) => sum + entry.totalMs, 0);
  return { points, average: points.length ? total2 / points.length : null, max: points.reduce((max, entry) => Math.max(max, entry.totalMs), 0) };
}
function sortByAverageDuration(items = [], averageFor) {
  return items.map((item, index) => ({ item, index, average: averageFor(item) })).sort((a, b2) => {
    const aMissing = !Number.isFinite(a.average);
    const bMissing = !Number.isFinite(b2.average);
    if (aMissing !== bMissing) return aMissing ? 1 : -1;
    return (aMissing ? 0 : a.average - b2.average) || a.index - b2.index;
  }).map(({ item }) => item);
}
function describeHistory(entries = []) {
  const summary = summarizeHistory(entries);
  if (!summary.total) return "\u6682\u65E0\u7B54\u9898\u5386\u53F2";
  const parts = [`\u6B63\u786E ${summary.passed}`, `\u9519\u8BEF ${summary.failed}`];
  if (summary.review) parts.push(`\u9700\u6838\u5BF9 ${summary.review}`);
  if (summary.incomplete) parts.push(`\u672A\u5B8C\u6210 ${summary.incomplete}`);
  return `\u6700\u8FD1 ${summary.total} \u6B21\uFF1A${parts.join(" \xB7 ")}`;
}
function formatHistoryTime(at, now = Date.now()) {
  const date2 = new Date(at);
  if (Number.isNaN(date2.getTime())) return "";
  const pad2 = (value) => String(value).padStart(2, "0");
  const time2 = `${pad2(date2.getHours())}:${pad2(date2.getMinutes())}`;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const day = new Date(date2);
  day.setHours(0, 0, 0, 0);
  const daysAgo = Math.round((today.getTime() - day.getTime()) / DAY_MS);
  if (daysAgo === 0) return `\u4ECA\u5929 ${time2}`;
  if (daysAgo === 1) return `\u6628\u5929 ${time2}`;
  const year = date2.getFullYear() === today.getFullYear() ? "" : `${date2.getFullYear()}/`;
  return `${year}${date2.getMonth() + 1}/${date2.getDate()} ${time2}`;
}

// public/measurement-store.js
var MEASUREMENT_LIMIT = 500;
var MEASUREMENT_VERSION = 1;
var VERDICTS = /* @__PURE__ */ new Set(["correct", "incorrect", "unscored", "error", "empty"]);
function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function identifier(value, limit) {
  if (typeof value !== "string") return null;
  const text2 = value.trim();
  return text2 && text2.length <= limit && !/[\u0000-\u001f\u007f-\u009f]/u.test(text2) ? text2 : null;
}
function finiteAmount(value, signed = false) {
  return Number.isFinite(value) && (signed || value >= 0) ? value : null;
}
function cleanUsage2(value) {
  const usage = readUsage(value);
  return {
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    totalTokens: usage.totalTokens,
    cachedInputTokens: usage.cachedInputTokens,
    reasoningTokens: usage.reasoningTokens
  };
}
function cleanCost(value) {
  const source = isRecord(value) ? value : {};
  const usd = finiteAmount(source.usd);
  return {
    usd,
    savingsUsd: finiteAmount(source.savingsUsd, true),
    complete: source.complete === true && usd !== null,
    cachedPriceKnown: source.cachedPriceKnown === true
  };
}
function cleanEntry2(value) {
  if (!isRecord(value)) return null;
  const id = identifier(value.id, 256);
  const configId = identifier(value.configId, 80);
  const model = identifier(value.model, 160);
  if (!id || !configId || !model || !Number.isSafeInteger(value.at) || value.at < 0 || !VERDICTS.has(value.verdict)) return null;
  const entry = {
    id,
    at: value.at,
    configId,
    model,
    verdict: value.verdict,
    usage: cleanUsage2(value.usage),
    cost: cleanCost(value.cost),
    totalMs: finiteAmount(value.totalMs)
  };
  const experimentId = identifier(value.experimentId, 100);
  if (experimentId) entry.experimentId = experimentId;
  if (value.cacheProbe === true) entry.cacheProbe = true;
  if (value.conversation === true) entry.conversation = true;
  if (Number.isInteger(value.round) && value.round >= 1 && value.round <= 10) entry.round = value.round;
  return entry;
}
function normalizeMeasurements(value) {
  const source = isRecord(value) && value.version === MEASUREMENT_VERSION && Array.isArray(value.entries) ? value.entries : [];
  const seen = /* @__PURE__ */ new Set();
  const entries = [];
  for (const candidate of source) {
    const entry = cleanEntry2(candidate);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    entries.push(entry);
  }
  entries.sort((left, right) => left.at - right.at);
  return { version: MEASUREMENT_VERSION, entries: entries.slice(-MEASUREMENT_LIMIT) };
}
function createMeasurement(result, config, { at = Date.now(), prompt = BENCHMARK.prompt, id } = {}) {
  if (!isRecord(result) || !isRecord(config) || result.loading || result.pending) return null;
  if (typeof prompt !== "string" || prompt.trim() !== BENCHMARK.prompt.trim()) return null;
  const verdict = judgeResult(result, prompt);
  const cost = Object.hasOwn(result, "cost") ? result.cost : estimateCost(result.usage, result.pricing || config.pricing);
  return cleanEntry2({
    id: id ?? result.measurementId,
    at,
    configId: config.id,
    model: config.model,
    verdict: verdict.state,
    usage: result.usage,
    cost,
    totalMs: result.totalMs,
    experimentId: result.experimentId,
    cacheProbe: result.cacheProbe,
    conversation: result.conversation,
    round: result.round
  });
}
function appendMeasurement(ledger, entry) {
  const base = normalizeMeasurements(ledger);
  const clean = cleanEntry2(entry);
  if (!clean || base.entries.some((candidate) => candidate.id === clean.id)) return base;
  return normalizeMeasurements({ version: MEASUREMENT_VERSION, entries: [...base.entries, clean] });
}
function measurementsFor(ledger, configs2, { experimentId = null } = {}) {
  const modelsByConfig = /* @__PURE__ */ new Map();
  for (const config of Array.isArray(configs2) ? configs2 : []) {
    const id = identifier(config?.id, 80);
    const model = identifier(config?.model, 160);
    if (!id || !model) continue;
    if (!modelsByConfig.has(id)) modelsByConfig.set(id, /* @__PURE__ */ new Set());
    modelsByConfig.get(id).add(model);
  }
  return normalizeMeasurements(ledger).entries.filter((entry) => modelsByConfig.get(entry.configId)?.has(entry.model) && (experimentId === null || entry.experimentId === experimentId));
}

// public/experiment-runner.js
var TEST_ROUNDS = Object.freeze([1, 3, 5, 10]);

// public/cache-probe.js
function cachePrefix(records) {
  return [
    "=== STATIC CACHE PROBE CONTEXT ===",
    "These neutral records are fixed reference material for cache measurement. They are unrelated to the question, do not supply a solution, and do not change the requested task. Answer only the final question.",
    ...Array.from({ length: records }, (_2, index) => `Neutral record ${(index + 1).toString(2).padStart(8, "0")}: archive label remains stable; paper folder rests on a shelf beside a plain envelope; the reference entry contains no task-specific information and no proposed solution.`),
    "=== END STATIC CONTEXT ===",
    "=== ORIGINAL QUESTION ===",
    ""
  ].join("\n");
}
var CACHE_PROBE_PREFIX = cachePrefix(64);
var CONVERSATION_PREFIX = cachePrefix(192);

// magpie/gateway.mjs
var gatewayConfig = { baseUrl: "https://magpie.local", apiKey: "via-host" };

// magpie/sidebar-width.js
var widthKey = "apicheck.sidebarWidth.v1";
var minimum = 192;
var maximum = 480;
var resultSpace = 400;
function readWidth(value) {
  const width = Number(value);
  return Number.isInteger(width) && width >= minimum && width <= maximum ? width : null;
}
function mountDivider(sidebar, local) {
  const bench = sidebar.parentElement;
  const divider = document.createElement("div");
  divider.className = "sidebar-divider";
  divider.tabIndex = 0;
  sidebar.id = "modelSidebar";
  divider.setAttribute("role", "separator");
  divider.setAttribute("aria-orientation", "vertical");
  divider.setAttribute("aria-controls", sidebar.id);
  divider.setAttribute("aria-label", "\u8C03\u6574\u6A21\u578B\u680F\u5BBD\u5EA6");
  divider.setAttribute("aria-valuemin", String(minimum));
  divider.title = "\u5DE6\u53F3\u62D6\u52A8\u6216\u6309\u65B9\u5411\u952E\u8C03\u6574\u5BBD\u5EA6\uFF0C\u53CC\u51FB\u6216\u6309 Enter \u6062\u590D\u9ED8\u8BA4";
  sidebar.after(divider);
  let preferred = readWidth(local.getItem(widthKey));
  let limit = maximum, automatic, width, drag;
  function draw(value) {
    width = Math.max(minimum, Math.min(limit, Math.round(value)));
    bench.style.setProperty("--models-width", width + "px");
    divider.setAttribute("aria-valuenow", String(width));
    divider.setAttribute("aria-valuetext", width + " \u50CF\u7D20");
  }
  function save(value) {
    draw(value ?? automatic);
    preferred = value === null ? null : width;
    if (preferred === null) local.removeItem(widthKey);
    else local.setItem(widthKey, String(width));
  }
  function finish(commit) {
    if (!drag) return;
    const { id, start } = drag;
    drag = null;
    bench.classList.remove("resizing");
    if (divider.hasPointerCapture(id)) divider.releasePointerCapture(id);
    if (commit && width !== start) save(width);
    else draw(preferred ?? automatic);
  }
  function resize() {
    if (!divider.offsetWidth) {
      finish(false);
      return;
    }
    const available = bench.clientWidth;
    limit = Math.max(minimum, Math.min(maximum, available - divider.offsetWidth - resultSpace));
    automatic = Math.max(208, Math.min(280, available * 0.27));
    divider.setAttribute("aria-valuemax", String(limit));
    draw(drag ? width : preferred ?? automatic);
  }
  const observer2 = new ResizeObserver(resize);
  observer2.observe(bench);
  divider.addEventListener("pointerdown", (event) => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    resize();
    divider.focus({ preventScroll: true });
    divider.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, start: width };
    bench.classList.add("resizing");
  });
  divider.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    if (event.pointerType === "mouse" && !(event.buttons & 1)) {
      finish(true);
      return;
    }
    draw(drag.start + event.clientX - drag.x);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    divider.addEventListener(type, (event) => {
      if (event.pointerId === drag?.id) finish(type === "pointerup");
    });
  }
  divider.addEventListener("dblclick", () => save(null));
  divider.addEventListener("keydown", (event) => {
    if (drag || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? 32 : 8;
    const keys = { ArrowLeft: width - step, ArrowRight: width + step, Home: minimum, End: limit, Enter: null };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    save(keys[event.key]);
  });
  const events = new AbortController();
  const { signal } = events;
  document.addEventListener("keydown", (event) => {
    if (drag && event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      finish(false);
    }
  }, { capture: true, signal });
  window.addEventListener("blur", () => finish(false), { signal });
  window.addEventListener("pagehide", (event) => {
    finish(false);
    if (!event.persisted) {
      observer2.disconnect();
      events.abort();
    }
  }, { signal });
}

// magpie/prompts.js
var promptKey = "apicheck.prompts.v1";
var maxPromptLength = 32e3;
function cleanPrompt(text2) {
  if (typeof text2 !== "string" || !text2.trim()) throw new Error("\u8BF7\u8F93\u5165\u63D0\u793A\u8BCD");
  if (text2.trim().length > maxPromptLength) throw new Error("\u63D0\u793A\u8BCD\u4E0D\u80FD\u8D85\u8FC7 32,000 \u4E2A\u5B57\u7B26");
  return text2.trim();
}
function validatePrompts(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("\u63D0\u793A\u8BCD\u8BBE\u7F6E\u65E0\u6548");
  for (const [id, entry] of Object.entries(value)) {
    if (!BENCHMARKS.some((task) => task.id === id) || !/^[a-f0-9-]{36}$/.test(entry?.revision) || Object.keys(entry).some((k2) => !["revision", "text"].includes(k2))) throw new Error("\u63D0\u793A\u8BCD\u8BBE\u7F6E\u65E0\u6548");
    cleanPrompt(entry.text);
  }
  return value;
}
function createTasks(local) {
  const overrides = validatePrompts(JSON.parse(local.getItem(promptKey) || "{}"));
  return BENCHMARKS.map((base) => ({
    id: base.id,
    name: base.name,
    original: base.prompt,
    get prompt() {
      return overrides[base.id]?.text ?? base.prompt;
    },
    get custom() {
      return this.prompt !== base.prompt;
    },
    get historyId() {
      return overrides[base.id]?.revision ?? base.id;
    },
    setPrompt(value) {
      const text2 = cleanPrompt(value);
      if (text2 === this.prompt) return false;
      if (text2 === base.prompt) delete overrides[base.id];
      else overrides[base.id] = { text: text2, revision: crypto.randomUUID() };
      local.setItem(promptKey, JSON.stringify(overrides));
      return true;
    }
  }));
}
function taskVerdict(result, task) {
  if (task.id === SVG_BENCHMARK.id) return judgeResult(result, SVG_BENCHMARK.prompt);
  if (task.prompt !== BENCHMARK.prompt && !result?.pending && !result?.loading && !result?.error && !result?.notice && result?.text?.trim()) {
    return { state: "unscored", label: "\u9700\u6838\u5BF9" };
  }
  return judgeResult(result, BENCHMARK.prompt);
}
function taskSummary(results2, task) {
  if (!task.custom) return summarizeResults(results2, task.prompt);
  const summary = summarizeResults(results2, task.prompt);
  summary.correct = summary.incorrect = 0;
  summary.errors = results2.filter((r) => ["empty", "error"].includes(taskVerdict(r, task).state)).length;
  summary.unscored = summary.completed - summary.errors;
  return summary;
}
function taskHistoryEntry(result, config, task) {
  if (!task.custom) return createHistoryEntry(result, config, { prompt: task.prompt });
  if (!config) return null;
  const verdict = taskVerdict(result, task);
  return {
    at: Date.now(),
    benchmark: task.historyId,
    model: config.model,
    effort: config.reasoningEffort,
    host: historyHost(config.baseUrl),
    state: verdict.state,
    totalMs: result.totalMs,
    note: result.notice || result.error,
    answer: result.text?.slice(0, 40)
  };
}
function taskExport(shown, task) {
  const report = createBenchmarkExport(shown, task.prompt);
  if (task.custom) {
    report.benchmark = task.id;
    report.custom = true;
    report.expectedAnswer = null;
    report.results.forEach((row, i2) => {
      row.verdict = taskVerdict(shown[i2], task).state;
    });
  }
  return report;
}

// magpie/drawing-size.js
var drawingSizeKey = "apicheck.drawingSize.v1";
var drawingSize = { min: 156, max: 328, step: 4, initial: 192 };
function readDrawingSize(value) {
  if (typeof value !== "string" || !/^\d{3}$/.test(value)) return null;
  const size = Number(value);
  const { min, max, step } = drawingSize;
  return size >= min && size <= max && (size - min) % step === 0 ? size : null;
}

// magpie/platform.js
async function openWorkspace(keys) {
  const params = new URLSearchParams(location.search);
  const root = document.documentElement;
  root.dataset.theme = params.get("theme") === "dark" ? "dark" : "light";
  const accent2 = params.get("accent");
  root.dataset.hostTheme = root.dataset.theme;
  if (/^#[\da-f]{6}$/i.test(accent2)) root.style.setProperty("--host-accent", accent2);
  const session = document.querySelector('meta[name="apicheck-session"]').content;
  let reconnecting, generation = 0, rebind = false;
  const changedAccounts = /* @__PURE__ */ new Set();
  const send = (path2, init = {}) => fetch(new URL(path2, location.href), {
    ...init,
    credentials: "omit",
    redirect: "error",
    headers: { ...init.headers, "x-apicheck": session }
  });
  async function resume() {
    const response = await send("/api/resume", { method: "POST", signal: AbortSignal.timeout(5e3) });
    if (!response.ok || !(await response.json()).ok) throw Object.assign(new Error("\u4F1A\u8BDD\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u7389\u8861"), { status: response.status });
    generation++;
    rebind = true;
  }
  async function request(path2, init = {}) {
    const test = ["/api/intelligence", "/api/compare", "/api/fingerprint"].includes(path2);
    const attempt = async () => {
      if (test && rebind) await restoreCatalog(init.signal);
      init.signal?.throwIfAborted();
      if (test && changedAccounts.size) {
        const body = JSON.parse(init.body);
        if ((body.configs || [body]).some((c) => changedAccounts.has(c.id))) {
          throw new Error("\u6307\u5B9A\u8D26\u53F7\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u65B0\u9009\u62E9");
        }
      }
      return send(path2, init);
    };
    const current = generation;
    const response = await attempt();
    if (response.status === 403 && (await response.clone().json().catch(() => null))?.code === "session_expired") {
      if (current === generation) {
        reconnecting ??= resume().finally(() => {
          reconnecting = void 0;
        });
        await reconnecting;
      }
      init.signal?.throwIfAborted();
      return attempt();
    }
    return response;
  }
  async function restoreCatalog(signal) {
    const next = await request("/api/models", { method: "POST", body: "{}", signal });
    if (!next.ok) throw new Error("\u91CD\u65B0\u8FDE\u63A5\u540E\u672A\u80FD\u8BFB\u53D6\u6A21\u578B\uFF0C\u8BF7\u5237\u65B0\u6A21\u578B\u5217\u8868");
    const { directory } = await next.json();
    const enabled = new Map(directory.flatMap((row) => row.accounts.map((a) => [a.ref, a.enabled])));
    for (const [id, account] of accounts) {
      if (enabled.get(id) !== account.enabled) changedAccounts.add(id);
    }
    rebind = false;
  }
  const transient = (error) => error.name === "TypeError" || error.name === "TimeoutError" || error.status === 408 || error.status >= 500;
  async function json(path2, payload) {
    const init = payload === void 0 ? {} : {
      method: "POST",
      body: JSON.stringify(payload),
      headers: { "content-type": "application/json" }
    };
    if (path2 === "/api/state") init.signal = AbortSignal.timeout(1e4);
    const read = payload === void 0 || path2 === "/api/models";
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await request(path2, init);
        if (!response.ok) {
          const error = (await response.json().catch(() => null))?.error;
          throw Object.assign(new Error(error || "\u672C\u673A\u670D\u52A1\u672A\u5C31\u7EEA"), { status: response.status });
        }
        return await response.json();
      } catch (error) {
        if (!read || !transient(error) || init.signal?.aborted || attempt >= 3) throw error;
        await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
      }
    }
  }
  const state = await json("/api/state");
  let catalogError = "";
  const initial = await json("/api/models", {}).catch((error) => {
    catalogError = error.message;
    return { models: [] };
  });
  const saved = JSON.parse(state[keys.configs] || "[]");
  const keyFor = (config) => config.id.startsWith("acct-") ? config.id : config.model;
  const auditChoice = saved.find((config) => config.auditChoice === true)?.id;
  const settings2 = new Map(saved.map(({ auditChoice: auditChoice2, wire, ...config }) => [keyFor(config), config]));
  const byModel = /* @__PURE__ */ new Map(), accounts = /* @__PURE__ */ new Map(), icons = /* @__PURE__ */ new Map();
  function applyCatalog({ models, directory = [], icons: marks = {} }) {
    byModel.clear();
    accounts.clear();
    icons.clear();
    for (const entry of directory) byModel.set(entry.id, entry);
    for (const [key2, value] of Object.entries(marks)) icons.set(key2, value);
    return models.flatMap((model) => {
      const entry = byModel.get(model);
      const base = { id: crypto.randomUUID(), name: model.split("/").at(-1).slice(0, 80), ...settings2.get(model), model };
      const targets = entry?.pinOnly ? [] : [base];
      for (const account of entry?.accounts || []) {
        if (!account.ref) continue;
        accounts.set(account.ref, account);
        const saved2 = settings2.get(account.ref);
        const generated = base.name.slice(0, 66) + " \xB7 #" + account.ref.slice(-6);
        const name = !saved2?.name || saved2.name === generated ? base.name : saved2.name;
        targets.push({ ...base, ...saved2, name, id: account.ref, model });
      }
      return targets;
    });
  }
  let configurations = applyCatalog(initial);
  const warn = document.getElementById("notice");
  function message2(text2) {
    warn.hidden = false;
    warn.textContent = text2;
  }
  const savedNotice = document.createElement("div");
  savedNotice.id = "saveStatus";
  savedNotice.hidden = true;
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "\u91CD\u8BD5";
  savedNotice.append(status, retry);
  document.body.append(savedNotice);
  let dirty = false, writing = false, retryTimer, failures = 0;
  function retrySave() {
    clearTimeout(retryTimer);
    retryTimer = void 0;
    void flush();
  }
  retry.addEventListener("click", retrySave);
  window.addEventListener("online", retrySave);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && dirty) retrySave();
  });
  window.addEventListener("pagehide", () => {
    clearTimeout(retryTimer);
    retryTimer = void 0;
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) retrySave();
  });
  async function flush() {
    if (!dirty || writing || retryTimer) return;
    writing = true;
    retry.disabled = true;
    try {
      while (dirty) {
        dirty = false;
        await json("/api/state", state);
        failures = 0;
        savedNotice.hidden = true;
      }
    } catch (error) {
      dirty = true;
      const temporary = transient(error);
      if (temporary) {
        const delay = Math.min(3e4, 500 * 2 ** failures++);
        retryTimer = setTimeout(retrySave, delay);
        if (failures === 1) return;
      }
      status.textContent = temporary ? "\u6682\u672A\u4FDD\u5B58\uFF0C\u6B63\u5728\u91CD\u8FDE\u672C\u673A\u670D\u52A1" : "\u66F4\u6539\u672A\u4FDD\u5B58 \xB7 " + error.message;
      savedNotice.hidden = false;
    } finally {
      writing = false;
      retry.disabled = false;
    }
  }
  function changed() {
    dirty = true;
    queueMicrotask(flush);
  }
  function saveSettings() {
    state[keys.configs] = JSON.stringify([...settings2.values()].map((config) => config.id === auditChoice ? { ...config, auditChoice: true } : config));
    changed();
  }
  function rememberModels(configs2) {
    for (const { model, name, id, reasoningEffort, temperature, pricing } of configs2) {
      settings2.set(keyFor({ id, model }), { model, name, id, reasoningEffort, temperature, pricing });
    }
    saveSettings();
  }
  if (configurations.some((c) => !settings2.has(keyFor(c)))) rememberModels(configurations);
  const local = {
    getItem(key2) {
      if (key2 === keys.configs) return JSON.stringify(configurations.map((c) => ({
        ...c,
        ...gatewayConfig
      })));
      return state[key2] ?? null;
    },
    setItem(key2, value) {
      if (key2 === keys.configs) return rememberModels(JSON.parse(value));
      if (key2 === keys.theme || state[key2] === value || !configurations.length && ![widthKey, promptKey, drawingSizeKey].includes(key2)) return;
      state[key2] = value;
      changed();
    },
    removeItem(key2) {
      if (!configurations.length && key2 !== widthKey || !(key2 in state)) return;
      delete state[key2];
      changed();
    }
  };
  if (!configurations.length) message2(catalogError ? "\u8BFB\u53D6\u7F51\u5173\u6A21\u578B\u5931\u8D25 \xB7 " + catalogError : "\u5C1A\u65E0\u53EF\u7528\u6A21\u578B\uFF0C\u8BF7\u5148\u5728 Magpie \u7684\u300C\u4F9B\u5E94\u5546\u300D\u4E2D\u6DFB\u52A0\u6A21\u578B\u3002");
  else if (initial.accountWarning) message2(initial.accountWarning);
  async function refresh() {
    const next = await json("/api/models", {});
    if (next.accountWarning && accounts.size) throw new Error("\u8D26\u53F7\u76EE\u5F55\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u5DF2\u4FDD\u7559\u539F\u5217\u8868");
    configurations = applyCatalog(next);
    changedAccounts.clear();
    rebind = false;
    if (configurations.some((c) => !settings2.has(keyFor(c)))) rememberModels(configurations);
    if (next.accountWarning) message2(next.accountWarning);
    else warn.hidden = true;
  }
  async function exportFile(kind, report, toast) {
    try {
      const { filename } = await json("/api/export", { kind, report: { ...report, tool: "\u7389\u8861" } });
      toast("\u5DF2\u4FDD\u5B58\u5230\u4E0B\u8F7D\u6587\u4EF6\u5939 \xB7 " + filename);
    } catch (error) {
      toast("\u5BFC\u51FA\u5931\u8D25 \xB7 " + error.message);
    }
  }
  return { request, json, local, refresh, exportFile, directory: byModel, icons, accounts };
}
async function copyOutput(value, toast) {
  try {
    await navigator.clipboard.writeText(value);
    toast("\u5DF2\u590D\u5236");
  } catch {
    const dialog = document.getElementById("copyDialog");
    const text2 = dialog.querySelector("textarea");
    text2.value = value;
    dialog.showModal();
    text2.focus();
    text2.select();
    if (document.execCommand("copy")) {
      dialog.close();
      toast("\u5DF2\u590D\u5236");
    }
  }
}

// magpie/speed.js
function outputSpeed(result) {
  const { totalMs, firstTokenMs } = result;
  const { outputTokens, reasoningTokens } = readUsage(result.usage);
  const answer = outputTokens - (reasoningTokens || 0);
  if (result.loading || result.pending || result.error || result.notice || !(outputTokens > 0) || !result.text?.trim() || !Number.isFinite(totalMs) || totalMs < 100 || answer <= 0) return null;
  const streamed = Number.isFinite(firstTokenMs) && firstTokenMs >= 0 && totalMs - firstTokenMs >= 100 && answer * 1e3 / (totalMs - firstTokenMs) < 1e4;
  const ms = streamed ? totalMs - firstTokenMs : totalMs;
  const speed = answer * 1e3 / ms;
  const rate = speed < 0.1 ? "<0.1" : speed < 10 ? speed.toFixed(1) : String(Math.round(speed));
  return {
    metric: streamed ? "\u8F93\u51FA\u901F\u7387" : "\u5168\u7A0B\u5747\u901F",
    value: rate + " token/\u79D2",
    label: (streamed ? "\u8F93\u51FA " : "\u5168\u7A0B\u5747\u901F ") + rate + " token/\u79D2",
    title: "\u8F93\u51FA " + answer + " token \xF7 " + (streamed ? "\u9996\u5B57\u540E\u7684\u8017\u65F6 " : "\u8BF7\u6C42\u603B\u8017\u65F6 ") + ms + " ms" + (reasoningTokens ? " \xB7 \u5DF2\u6392\u9664 " + reasoningTokens + " \u4E2A\u63A8\u7406 token" : "")
  };
}

// magpie/result-view.js
function providerFallback(info) {
  if (info?.routing) return "git-compare-arrows";
  return info?.provider === "openai" ? "openai" : "server";
}
var paintedMarks = /* @__PURE__ */ new WeakMap();
function renderProviderMark(mark, info, platform2, node2, icon2) {
  const src = platform2.icons.get(info?.provider);
  const fallback = providerFallback(info);
  const key2 = src?.startsWith("data:image/") ? src : fallback;
  if (paintedMarks.get(mark) === key2) return;
  paintedMarks.set(mark, key2);
  mark.setAttribute("aria-hidden", "true");
  function showFallback() {
    const symbol = icon2(fallback);
    if (fallback === "openai") symbol.classList.replace("icon", "provider-logo");
    mark.replaceChildren(symbol);
  }
  if (key2 === fallback) return showFallback();
  const image = node2("img");
  image.alt = "";
  image.draggable = false;
  image.addEventListener("error", () => {
    if (image.parentElement === mark) showFallback();
  }, { once: true });
  image.src = src;
  mark.replaceChildren(image);
}
function providerMark(info, platform2, node2, icon2) {
  const mark = node2("span", "provider-mark");
  renderProviderMark(mark, info, platform2, node2, icon2);
  return mark;
}
function renderTargetSource(element, info) {
  if (element.title === info.title && element.textContent === info.subtitle) return;
  element.classList.remove("mono");
  element.classList.add("target-source");
  element.title = info.title;
  element.textContent = info.subtitle;
}
function accountLabel(id, model, platform2) {
  const info = platform2.directory.get(model);
  if (!id?.startsWith("acct-")) return info?.routing ? "" : "\u81EA\u52A8\u5206\u914D";
  const label = platform2.accounts.get(id)?.label;
  const suffix = "#" + id.slice(-6).toUpperCase();
  if (!label) return "\u6307\u5B9A\u8D26\u53F7 " + suffix;
  const duplicate = info?.accounts?.some((other) => other.ref && other.ref !== id && other.label === label);
  return duplicate ? suffix + " \xB7 " + label : label;
}
function targetInfo(config, platform2, returnedModel = config.model) {
  const info = platform2.directory.get(config.model);
  const account = platform2.accounts.get(config.id);
  const model = config.model.slice(config.model.indexOf("/") + 1);
  const source = info?.source || info?.provider || config.model.includes("/") && config.model.split("/")[0] || "Magpie";
  const route = accountLabel(config.id, config.model, platform2);
  const routeLabel = [source, route].filter(Boolean).join(" \xB7 ");
  const subtitle = config.name === model ? routeLabel : routeLabel + " \xB7 " + model;
  const title = [config.model, returnedModel !== config.model && "\u8FD4\u56DE\u6A21\u578B " + returnedModel, subtitle].filter(Boolean).join("\n");
  return { source, route, routeLabel, subtitle, title, paused: account?.enabled === false, provider: info?.provider, routing: info?.routing };
}
function mountResultDetail({ ui: ui2, node: node2, icon: icon2, platform: platform2, formatCount: formatCount2, formatMoney: formatMoney2, verdictBadge: verdictBadge2 }) {
  const { resultDialog: dialog, resultDialogHeading: heading, resultDetailModel: subtitle, resultDetailMeta: meta } = ui2;
  const header = dialog.querySelector(".modal-heading");
  const mark = node2("span", "provider-icon");
  const verdict = node2("div", "detail-verdict");
  const paused = node2("span", "result-paused", "\u5DF2\u505C\u7528");
  const title = node2("div", "result-name");
  heading.tabIndex = -1;
  title.append(heading, paused);
  subtitle.className = "detail-route";
  subtitle.before(title);
  header.prepend(mark);
  header.lastElementChild.before(verdict);
  dialog.querySelector(".modal-content").prepend(meta);
  const metrics = node2("dl", "detail-metrics");
  function field(label) {
    const group = node2("div"), term = node2("dt", "", label), data = node2("dd"), value = node2("span");
    data.append(value);
    group.append(term, data);
    metrics.append(group);
    return { term, value };
  }
  const elapsed = field("\u603B\u8017\u65F6"), first = field("\u9996\u5B57\u5EF6\u8FDF"), rate = field("\u8F93\u51FA\u901F\u7387"), total2 = field("Token \u7528\u91CF");
  const breakdown = node2("div", "detail-usage");
  const cost = node2("div", "detail-cost");
  meta.replaceChildren(metrics, breakdown);
  dialog.querySelector(".modal-footer").prepend(cost);
  ui2.resultReasoning.querySelector("summary").firstChild.textContent = "\u601D\u8003\u6458\u8981";
  let previous;
  return (result, config, ms) => {
    elapsed.value.textContent = formatFirstTokenDelay(ms);
    const info = targetInfo(config, platform2, result.model);
    const speed = outputSpeed(result);
    const usage = readUsage(result.usage);
    const current = verdict.firstElementChild;
    const badge = result.loading && current?.dataset.state === "running" ? current : verdictBadge2(result);
    renderProviderMark(mark, info, platform2, node2, icon2);
    renderTargetSource(subtitle, info);
    const key2 = JSON.stringify([result.id, result.name, info, badge.dataset?.state, result.firstTokenMs, speed, usage, result.cost]);
    if (key2 === previous) return;
    previous = key2;
    heading.textContent = result.name;
    heading.title = info.title;
    paused.hidden = !info.paused;
    if (badge !== current) verdict.replaceChildren(badge);
    first.value.textContent = formatFirstTokenDelay(result.firstTokenMs);
    rate.term.textContent = speed?.metric || "\u8F93\u51FA\u901F\u7387";
    rate.value.textContent = speed?.value || "\u2014";
    rate.value.title = speed?.title || "";
    total2.value.textContent = formatCount2(resultTokenCount(result.usage));
    breakdown.replaceChildren();
    function tokens(label, value, subset, count3) {
      if (value === null && count3 === null) return;
      const item = node2("span", "", label + " " + formatCount2(value));
      if (count3 !== null) item.append(node2("span", "", `\uFF08\u542B${subset} ${formatCount2(count3)}\uFF09`));
      breakdown.append(item);
    }
    tokens("\u8F93\u5165", usage.inputTokens, "\u7F13\u5B58", usage.cachedInputTokens);
    tokens("\u8F93\u51FA", usage.outputTokens, "\u63A8\u7406", usage.reasoningTokens);
    cost.hidden = !Number.isFinite(result.cost?.usd);
    cost.textContent = cost.hidden ? "" : (result.cost.complete ? "\u4F30\u7B97\u8D39\u7528 " : "\u57FA\u51C6\u4F30\u7B97 ") + formatMoney2(result.cost.usd);
    cost.title = result.cost?.complete ? "\u7F8E\u5143" : "\u7F8E\u5143 \xB7 \u7F13\u5B58\u4FE1\u606F\u4E0D\u5168\u6216\u672A\u8BA1\u7F13\u5B58\u5199\u5165\u52A0\u4EF7";
  };
}
function arrangeResult(node2, { row, model, answer, verdict, actions, history, average, cost, duration, firstToken, tokens, name }) {
  const paused = node2("span", "result-paused", "\u5DF2\u505C\u7528");
  const title = node2("div", "result-name");
  name.replaceWith(title);
  title.append(name, paused);
  const outcome2 = node2("div", "result-outcome");
  outcome2.append(answer, verdict);
  const metrics = node2("dl", "result-metrics");
  const speed = node2("span", "row-speed");
  const cache = node2("span", "row-cache");
  function metric(label, value) {
    const field = node2("div");
    const term = node2("dt", "", label);
    const data = node2("dd");
    data.append(value);
    field.append(term, data);
    metrics.append(field);
    return term;
  }
  metric("\u603B\u8017\u65F6", duration);
  metric("\u9996\u5B57\u5EF6\u8FDF", firstToken);
  const speedLabel = metric("\u8F93\u51FA\u901F\u7387", speed);
  metric("Token \u7528\u91CF", tokens);
  const cacheLabel = metric("\u7F13\u5B58\u547D\u4E2D", cache);
  const foot = node2("div", "result-foot");
  const recent = node2("div", "result-recent");
  const recentLabel = node2("span", "recent-label");
  recent.append(recentLabel, history, average);
  foot.append(recent, cost);
  row.append(model, outcome2, metrics, foot, actions);
  return { paused, speed, cache, speedLabel, cacheLabel, metrics, recentLabel, recent, foot };
}
function updateResultFields(el, result, usage, cacheFraction, formatCount2, formatPercent2) {
  const speed = outputSpeed(result);
  el.speedLabel.textContent = speed?.metric || "\u8F93\u51FA\u901F\u7387";
  el.speed.textContent = speed?.value || "\u2014";
  el.speed.title = speed?.title || "\u9700\u8981\u63A5\u53E3\u8FD4\u56DE\u8F93\u51FA Token \u548C\u6709\u6548\u8017\u65F6";
  const countOnly = cacheFraction === null && usage.cachedInputTokens !== null;
  el.cacheLabel.textContent = countOnly ? "\u7F13\u5B58 Token" : "\u7F13\u5B58\u547D\u4E2D";
  el.cache.textContent = countOnly ? formatCount2(usage.cachedInputTokens) : formatPercent2(cacheFraction);
  el.cache.title = el.tokens.title;
  el.answer.hidden = result.pending || result.loading && !result.text;
  el.metrics.hidden = Boolean(result.pending);
  el.cost.hidden = !Number.isFinite(result.cost?.usd);
  const n = el.history.childElementCount;
  el.recent.hidden = n === 0 || result.loading && n === 1;
  el.recentLabel.textContent = "\u6700\u8FD1 " + n + " \u6B21";
  el.average.hidden = !el.average.querySelector(".average-value") || n < 2;
  el.foot.hidden = el.cost.hidden && el.recent.hidden;
}

// magpie/disclosure.js
function animateDisclosure(disclosure, { prepare, remember, reveal } = {}) {
  const summary = disclosure.querySelector(":scope > summary");
  let motion2;
  if (prepare || remember) disclosure.addEventListener("toggle", () => {
    if (!disclosure.isConnected || motion2) return;
    if (disclosure.open) prepare?.();
    remember?.(disclosure.open);
  });
  summary.addEventListener("click", (event) => {
    if (event.defaultPrevented || !disclosure.animate) return;
    if (!motion2 && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    const opening = !disclosure.open || disclosure.classList.contains("closing");
    remember?.(opening);
    disclosure.classList.toggle("closing", !opening);
    if (motion2) {
      motion2.reverse();
      return;
    }
    if (opening) {
      prepare?.();
      disclosure.open = true;
    }
    let closed, open3;
    if (reveal) {
      closed = { gridTemplateRows: "0fr" };
      open3 = { gridTemplateRows: "1fr" };
    } else {
      const box = disclosure.getBoundingClientRect();
      const style = getComputedStyle(disclosure);
      const bottom = parseFloat(style.paddingBottom) + parseFloat(style.borderBottomWidth);
      closed = { height: summary.getBoundingClientRect().bottom - box.top + bottom + "px" };
      open3 = { height: box.height + "px" };
    }
    disclosure.classList.add("animating");
    motion2 = (reveal || disclosure).animate(opening ? [closed, open3] : [open3, closed], {
      duration: 210,
      easing: "cubic-bezier(.25,.7,.25,1)",
      fill: "both"
    });
    motion2.onfinish = () => {
      disclosure.open = !disclosure.classList.contains("closing");
      disclosure.classList.remove("animating", "closing");
      motion2.cancel();
      motion2 = null;
    };
  });
}

// magpie/fingerprint-match.js
function requestedCandidate(model, candidates = []) {
  const name = model?.split("/").at(-1).trim().toLowerCase();
  if (!name) return;
  return candidates.find((entry) => [entry.model, entry.name].some((value) => value?.toLowerCase() === name));
}
function fingerprintTone(result) {
  const [first, second] = result.candidates || [];
  if (result.decision !== "scored" || result.used !== 3 || !Number.isFinite(first?.probability) || !Number.isFinite(second?.probability) || first.probability - second.probability < 0.01) return "neutral";
  const requested = requestedCandidate(result.model, result.candidates);
  if (!requested) return "neutral";
  return requested === first ? "match" : "mismatch";
}

// magpie/error-popover.js
var panel;
var message;
var anchor;
var pinned;
var leaveTimer;
function close2() {
  clearTimeout(leaveTimer);
  anchor?.setAttribute("aria-expanded", "false");
  anchor = null;
  pinned = false;
  panel.hidePopover();
  observer.disconnect();
}
var observer = new MutationObserver(() => {
  if (anchor && !anchor.getClientRects().length) close2();
});
function leave() {
  clearTimeout(leaveTimer);
  if (!pinned) leaveTimer = setTimeout(close2, 160);
}
function open2(button, detail) {
  clearTimeout(leaveTimer);
  if (anchor === button) return;
  if (anchor) close2();
  anchor = button;
  button.setAttribute("aria-expanded", "true");
  message.textContent = detail;
  const rect = button.getBoundingClientRect();
  const below = innerHeight - rect.bottom - 8;
  const above = rect.top - 8;
  panel.style.maxHeight = Math.max(below, above) + "px";
  panel.showPopover();
  panel.scrollTop = 0;
  const { width, height } = panel.getBoundingClientRect();
  panel.style.left = Math.max(8, Math.min(rect.left, innerWidth - width - 8)) + "px";
  panel.style.top = (below >= height || below >= above ? rect.bottom : rect.top - height) + "px";
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
}
function mount(node2) {
  panel = node2("section", "error-popover");
  panel.id = "testErrorDetails";
  panel.setAttribute("popover", "manual");
  panel.setAttribute("aria-label", "\u9519\u8BEF\u8BE6\u60C5");
  message = node2("div", "error-popover-message");
  panel.append(node2("strong", "", "\u9519\u8BEF\u8BE6\u60C5"), message);
  document.body.append(panel);
  panel.addEventListener("pointerenter", () => clearTimeout(leaveTimer));
  panel.addEventListener("pointerleave", leave);
  window.addEventListener("pointerdown", (event) => {
    if (anchor && !anchor.contains(event.target) && !panel.contains(event.target)) close2();
  }, true);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && anchor) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close2();
    }
  }, true);
  window.addEventListener("scroll", (event) => {
    if (anchor && !panel.contains(event.target)) close2();
  }, { capture: true, passive: true });
  window.addEventListener("resize", () => {
    if (anchor) close2();
  });
}
function errorTrigger(node2, className, label, detail) {
  if (!panel) mount(node2);
  const button = node2("button", "error-trigger " + className, label);
  button.type = "button";
  button.setAttribute("aria-controls", panel.id);
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-label", label + "\uFF0C\u67E5\u770B\u9519\u8BEF\u8BE6\u60C5");
  button.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse" && !pinned) open2(button, detail);
  });
  button.addEventListener("pointerleave", () => {
    if (anchor === button) leave();
  });
  button.addEventListener("focus", () => {
    if (button.matches(":focus-visible")) open2(button, detail);
  });
  button.addEventListener("blur", () => {
    if (anchor === button) close2();
  });
  button.addEventListener("click", () => {
    if (anchor === button && pinned) close2();
    else {
      open2(button, detail);
      pinned = true;
    }
  });
  return button;
}

// magpie/fingerprint-view.js
var key = "apicheck.fingerprints.v1";
var labels = { scored: "\u5B8C\u6210", partial: "\u90E8\u5206\u6837\u672C", not_model: "\u5E8F\u5217\u7279\u5F81\u4E0D\u7B26", unscorable: "\u6837\u672C\u4E0D\u8DB3" };
function percentage(value) {
  if (!Number.isFinite(value)) return "\u2014";
  if (value > 0 && value < 1e-3) return "<0.1%";
  return (100 * value).toFixed(1) + "%";
}
function rankingTable(node2, candidates, caption) {
  const calibrated = Number.isFinite(candidates[0].probability);
  const table = node2("ol", "fp-ranking");
  table.classList.toggle("has-probabilities", calibrated);
  table.tabIndex = 0;
  table.setAttribute("aria-label", caption);
  for (const [index, entry] of candidates.entries()) {
    const line = node2("li");
    line.append(node2("span", "fp-rank", String(index + 1)), node2("span", "fp-candidate", entry.name));
    if (calibrated) {
      const track = node2("span", "fp-track");
      track.setAttribute("aria-hidden", "true");
      const value = Number.isFinite(entry.probability) ? Math.max(0, Math.min(1, entry.probability)) : 0;
      track.style.setProperty("--share", value * 100 + "%");
      line.append(track, node2("span", "fp-percent", percentage(entry.probability)));
    }
    table.append(line);
  }
  const note = candidates[0].probability == null ? "\u5F53\u524D\u6837\u672C\u4EC5\u652F\u6301\u6392\u5E8F\uFF0C\u6CA1\u6709\u6821\u51C6\u6982\u7387\u3002" : "\u767E\u5206\u6BD4\u4E3A\u53C2\u8003\u5E93\u5185\u76F8\u5BF9\u6982\u7387\uFF0C\u4E0D\u5305\u542B\u5E93\u5916\u6A21\u578B\u3002";
  return [table, node2("small", "", note)];
}
function fingerprintView({ ui: ui2, platform: platform2, configs: configs2, selectedIds, icon: icon2, node: node2, showToast: showToast2, update }) {
  const tab = node2("label", "mode-option");
  tab.htmlFor = "modeFingerprint";
  const radio = node2("input");
  Object.assign(radio, { type: "radio", name: "mode", id: tab.htmlFor, value: "fingerprint" });
  const mark = node2("span", "mode-icon"), caption = node2("span", "mode-text");
  mark.append(icon2("fingerprint-pattern"));
  caption.append(node2("strong", "", "\u6307\u7EB9\u6D4B\u8BD5"));
  tab.append(radio, mark, caption);
  document.querySelector(".mode-switch").append(tab);
  const start = node2("button", "primary-button");
  start.id = "fingerprintStart";
  start.setAttribute("aria-keyshortcuts", "Control+Enter Meta+Enter");
  ui2.startTest.after(start);
  const view = node2("section", "fingerprint-view");
  view.id = "fingerprintView";
  const intro = node2("section", "fp-intro");
  const heading = node2("div", "fp-heading");
  const bank = node2("span", "fp-bank", "\u8BFB\u53D6\u672C\u5730\u53C2\u8003\u5E93\u2026");
  bank.setAttribute("role", "status");
  const retryBank = node2("button", "link-button fp-bank-retry", "\u91CD\u8BD5");
  retryBank.type = "button";
  retryBank.hidden = true;
  retryBank.setAttribute("aria-label", "\u91CD\u8BD5\u52A0\u8F7D\u6307\u7EB9\u53C2\u8003\u5E93");
  const bankStatus = node2("div", "fp-bank-status");
  bankStatus.append(bank, retryBank);
  heading.append(node2("h2", "", "\u6A21\u578B\u6307\u7EB9"), bankStatus);
  const info = node2("p", "", "\u6BCF\u4E2A\u76EE\u6807\u91C7\u6837 3 \u6B21\uFF0C\u4E0E\u672C\u5730\u53C2\u8003\u5E93\u6BD4\u5BF9\u6570\u5B57\u5206\u5E03\u548C\u5E8F\u5217\u7279\u5F81\u3002\u6392\u540D\u4EC5\u4F9B\u53C2\u8003\uFF0C\u4E0D\u80FD\u8BC1\u660E\u6A21\u578B\u8EAB\u4EFD\u3002");
  const estimate = node2("p", "fp-estimate");
  const status = node2("div", "fp-status");
  status.setAttribute("role", "status");
  intro.append(heading, info, estimate);
  const list = node2("div", "fp-list");
  view.append(intro, status, list);
  ui2.compareView.after(view);
  const saved = JSON.parse(platform2.local.getItem(key) || "{}");
  const controllers = /* @__PURE__ */ new Set();
  const batch = /* @__PURE__ */ new Map();
  const cards = /* @__PURE__ */ new Map();
  const expanded = /* @__PURE__ */ new Set();
  let reference, loadingReference, lastView, initialSelection;
  const busy = () => controllers.size > 0;
  const chosen = () => configs2().filter((c) => selectedIds().has(c.id));
  function paintSample(tile, index, sample, finished) {
    const failed = sample?.error || sample?.state === "failed";
    const active = sample?.state === "running" && !failed;
    const state = failed ? "\u5931\u8D25" : active ? "\u91C7\u96C6\u4E2D" : sample ? "\u5DF2\u8FD4\u56DE" : finished ? "\u672A\u91C7\u96C6" : "\u51C6\u5907\u4E2D";
    const label = "\u91C7\u6837 " + (index + 1);
    const counter2 = sample ? `${sample.count} / ${sample.expected}` : "\u2014";
    tile.dataset.state = active ? "running" : failed ? "failed" : sample ? "done" : "idle";
    tile.querySelector("small").textContent = label + " \xB7 " + state;
    tile.querySelector("span").textContent = counter2;
    if (active && sample.expected > 0) {
      const value = Math.min(sample.expected, Math.max(0, sample.count));
      tile.style.setProperty("--sample-progress", 100 * value / sample.expected + "%");
      tile.setAttribute("role", "progressbar");
      tile.setAttribute("aria-label", label);
      tile.setAttribute("aria-valuemax", String(sample.expected));
      tile.setAttribute("aria-valuenow", String(value));
      tile.setAttribute("aria-valuetext", state + " " + counter2);
    } else {
      for (const attr of ["role", "aria-label", "aria-valuemax", "aria-valuenow", "aria-valuetext"]) tile.removeAttribute(attr);
    }
    if (sample?.error) tile.append(errorTrigger(
      node2,
      "fp-error",
      sample.error,
      [sample.error, sample.detail].filter(Boolean).join("\n\n")
    ));
  }
  function resultCard(config, info2, nextOnly) {
    const item = node2("article", "fp-card");
    const targetLabel = config.name + " \xB7 " + info2.subtitle;
    item.setAttribute("aria-label", targetLabel + " \u7684\u6307\u7EB9\u6D4B\u8BD5");
    const title = node2("div", "fp-heading");
    const retry = node2("button", "subtle-button fp-retry");
    retry.append(icon2("rotate-ccw"), node2("span", "", "\u91CD\u65B0\u68C0\u6D4B"));
    retry.title = "\u91CD\u65B0\u68C0\u6D4B " + targetLabel;
    retry.setAttribute("aria-label", retry.title);
    retry.addEventListener("click", () => {
      const next = configs2().find((c) => c.id === config.id);
      if (next) void run([next], retry);
    });
    const identity = node2("div", "fp-identity");
    const mark2 = node2("span", "provider-icon");
    const target = node2("div", "fp-target");
    const name = node2("div", "result-name");
    name.append(node2("strong", "", config.name));
    if (info2.paused) name.append(node2("span", "result-paused", "\u5DF2\u505C\u7528"));
    target.title = config.name + "\n" + info2.title;
    const source = node2("small", "fp-source");
    target.append(name, source);
    if (nextOnly) target.append(node2("small", "fp-next", "\u4E0B\u6B21\u5DF2\u9009 \xB7 \u672A\u53C2\u52A0\u672C\u8F6E"));
    identity.append(mark2, target);
    title.append(identity, retry);
    item.append(title);
    return { item, retry, targetLabel, source, mark: mark2 };
  }
  function renderResult(card, id, result) {
    const { item, targetLabel } = card;
    while (item.childElementCount > 1) item.lastElementChild.remove();
    card.result = result;
    card.tiles = null;
    if (!result) {
      item.append(node2("p", "fp-note", "\u7B49\u5F85\u5F00\u59CB"));
      return;
    }
    const samples = node2("div", "fp-samples");
    card.tiles = samples.children;
    for (let index = 0; index < 3; index++) {
      const sample = result.samples?.[index];
      const tile = node2("div", "fp-sample");
      tile.append(node2("small"), node2("span"));
      paintSample(tile, index, sample, result.decision);
      samples.append(tile);
    }
    let content = item;
    const candidates = result.candidates || [];
    let restoreRanking;
    if (candidates.length) {
      let showRanking2 = function() {
        if (details.querySelector(".fp-ranking")) return;
        const header = node2("div", "fp-rank-heading");
        header.append(
          node2("strong", "fp-expanded-title", caption2),
          node2("small", "", Number.isFinite(top.probability) ? "\u5E93\u5185\u76F8\u5BF9\u6982\u7387" : "\u4EC5\u6392\u540D")
        );
        details.append(header, ...rankingTable(node2, candidates, caption2));
      };
      var showRanking = showRanking2;
      const top = candidates[0];
      const disclosure = node2("details", "fp-disclosure");
      disclosure.dataset.tone = fingerprintTone(result);
      const summary = node2("summary", "fp-match");
      const match = node2("span", "fp-top");
      const score = Number.isFinite(top.probability) ? percentage(top.probability) : result.decision === "partial" ? `\u90E8\u5206\u6837\u672C ${result.used}/3` : "\u4EC5\u6392\u540D";
      const model = node2("span", "fp-match-model");
      model.append(node2("span", "", "\u6700\u63A5\u8FD1"), node2("strong", "", top.name));
      const probability = node2("span", "fp-probability");
      if (Number.isFinite(top.probability)) probability.append(node2("span", "fp-probability-label", "\u5E93\u5185\u6982\u7387"));
      probability.append(node2("span", "fp-score", score));
      match.append(model, probability);
      const caption2 = result.completeRanking ? `\u5168\u90E8\u5019\u9009 \xB7 ${candidates.length}` : `\u5386\u53F2\u8BB0\u5F55 \xB7 \u4EC5\u4FDD\u5B58\u524D ${candidates.length} \u540D`;
      summary.append(match, icon2("chevron-down"));
      summary.title = "\u67E5\u770B\u91C7\u6837\u8BE6\u60C5\u548C\u5019\u9009\u6392\u540D";
      summary.setAttribute("aria-label", targetLabel + "\uFF0C\u6700\u63A5\u8FD1 " + top.name + "\uFF0C" + score + "\uFF0C" + summary.title);
      const details = node2("div", "fp-details");
      details.setAttribute("role", "region");
      details.setAttribute("aria-label", targetLabel + " \u7684\u91C7\u6837\u4E0E\u6392\u540D");
      disclosure.append(summary, details);
      item.append(disclosure);
      content = details;
      animateDisclosure(disclosure, { prepare: showRanking2, remember: (open3) => {
        if (open3) expanded.add(id);
        else expanded.delete(id);
      } });
      disclosure.open = expanded.has(id);
      if (disclosure.open) restoreRanking = showRanking2;
    }
    if (result.decision) {
      const meta = node2("div", "fp-sample-heading");
      const label = candidates.length ? "\u91C7\u6837\u8BE6\u60C5" : labels[result.decision];
      meta.append(
        node2("strong", "", label),
        node2("span", "", `${result.used}/3 \u6709\u6548`),
        node2("time", "", new Date(result.at).toLocaleString("zh-CN", { hour12: false }))
      );
      content.append(meta);
    }
    content.append(samples);
    if (result.bankDate && result.bankDate !== reference?.date) content.append(node2("small", "fp-note", "\u53C2\u8003\u5E93 " + result.bankDate.slice(0, 10)));
    if (result.decision && !candidates.length) item.append(node2(
      "p",
      "fp-note",
      result.decision === "not_model" ? "\u6570\u5B57\u53D8\u5316\u6A21\u5F0F\u4E0E\u5E93\u5185\u6837\u672C\u4E0D\u7B26\uFF0C\u672C\u8F6E\u4E0D\u6392\u540D\u3002" : "\u6CA1\u6709\u8DB3\u591F\u7684\u6709\u6548\u6570\u5B57\u751F\u6210\u6392\u540D\u3002"
    ));
    restoreRanking?.();
  }
  function render3() {
    const targets = chosen();
    const active = busy();
    const signature = JSON.stringify(targets.map((c) => [c.id, c.name, c.wire, c.reasoningEffort]));
    if (lastView && lastView !== signature && !active) {
      batch.clear();
      status.textContent = "";
    }
    lastView = signature;
    if (!radio.checked) return;
    const plan = active ? [...batch.values()].map((entry) => entry.config) : targets;
    const paused = plan.filter((t) => platform2.accounts.get(t.id)?.enabled === false).length;
    estimate.textContent = plan.length ? `${active ? "\u672C\u8F6E " : ""}${plan.length} \u4E2A\u76EE\u6807 \xB7 \u8BA1\u5212 ${3 * plan.length} \u6B21\u91C7\u6837 \xB7 \u5C06\u6D88\u8017\u6A21\u578B\u989D\u5EA6${paused ? " \xB7 \u542B " + paused + " \u4E2A\u505C\u7528\u8D26\u53F7" : ""}` : "\u8BF7\u4ECE\u5DE6\u4FA7\u52FE\u9009\u6A21\u578B\u6216\u6307\u5B9A\u8D26\u53F7\u3002";
    start.disabled = !active && (!targets.length || !reference);
    start.dataset.stopping = String(active);
    start.replaceChildren(icon2(active ? "square" : "fingerprint-pattern"), node2("span", "", active ? "\u505C\u6B62\u68C0\u6D4B" : "\u5F00\u59CB\u68C0\u6D4B"));
    const visible = configs2().filter((c) => selectedIds().has(c.id) || batch.has(c.id));
    const available = new Set(visible.map((c) => c.id));
    for (const { config } of batch.values()) {
      if (!available.has(config.id)) visible.push(config);
    }
    for (const [id, card] of cards) {
      if (available.has(id) || batch.has(id)) continue;
      card.item.remove();
      cards.delete(id);
    }
    for (const [index, current] of visible.entries()) {
      const { id } = current;
      const entry = batch.get(id);
      const config = entry?.config || current;
      const result = entry?.progress || saved[id];
      const info2 = targetInfo(config, platform2);
      const nextOnly = active && !batch.has(id) && !initialSelection.has(id);
      const headerKey = JSON.stringify([config.name, info2, nextOnly, reference?.date]);
      let card = cards.get(id);
      if (card?.headerKey !== headerKey) {
        card?.item.remove();
        card = resultCard(config, info2, nextOnly);
        card.headerKey = headerKey;
        cards.set(id, card);
      }
      if (card.result !== result || !card.item.isConnected) renderResult(card, id, result);
      renderProviderMark(card.mark, info2, platform2, node2, icon2);
      renderTargetSource(card.source, info2);
      card.retry.disabled = Boolean(entry?.progress) || !reference || !available.has(id);
      const at = list.children[index];
      if (at !== card.item) list.insertBefore(card.item, at || null);
    }
  }
  function updateStatus() {
    const entries = [...batch.values()];
    const completed = entries.filter((entry) => entry.result);
    const interrupted = entries.filter((entry) => entry.error);
    if (busy()) {
      status.textContent = `\u6B63\u5728\u68C0\u6D4B \xB7 \u5DF2\u5B8C\u6210 ${completed.length} / ${batch.size} \u4E2A\u76EE\u6807` + (interrupted.length ? ` \xB7 ${interrupted.length} \u4E2A\u4E2D\u65AD` : "");
    } else if (interrupted.length) {
      status.textContent = "\u68C0\u6D4B\u4E2D\u65AD \xB7 " + interrupted[0].error;
    } else if (completed.length < batch.size) {
      status.textContent = "\u5DF2\u505C\u6B62 \xB7 \u672A\u5B8C\u6210\u7684\u76EE\u6807\u4FDD\u7559\u4E0A\u4E00\u6B21\u7ED3\u679C";
    } else {
      const scored = completed.filter((entry) => entry.result.candidates?.length).length;
      status.textContent = `\u672C\u8F6E\u5DF2\u7ED3\u675F \xB7 ${scored} / ${batch.size} \u4E2A\u76EE\u6807\u83B7\u5F97\u6392\u540D`;
    }
  }
  async function run(targets, retry) {
    if (!targets.length || !reference || targets.some((c) => batch.get(c.id)?.progress)) return;
    const retryTop = retry?.getBoundingClientRect().top;
    if (!busy()) {
      initialSelection = new Set(selectedIds());
      batch.clear();
    }
    const controller = new AbortController();
    const { signal } = controller;
    controllers.add(controller);
    const pending = new Map(targets.map((config) => [config.id, { config, progress: { samples: [] } }]));
    for (const [id, entry] of pending) batch.set(id, entry);
    try {
      updateStatus();
      update();
      if (retry) {
        const button = cards.get(targets[0].id).retry;
        const shift = button.getBoundingClientRect().top - retryTop;
        if (shift) list.closest(".workspace-scroll").scrollTop += shift;
      }
      const response = await platform2.request("/api/fingerprint", {
        method: "POST",
        signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ retry: Boolean(retry), configs: targets.map(({ id, model, wire, reasoningEffort }) => ({ id, model, wire, reasoningEffort })) })
      });
      await readComparisonStream(response, (event) => {
        if (event.type === "start") platform2.refreshRankings();
        if (event.type === "sample" && pending.has(event.id)) {
          const { index, count: count3, expected, state } = event;
          const sample = { count: count3, expected, state };
          pending.get(event.id).progress.samples[index] = sample;
          const tile = cards.get(event.id)?.tiles?.[index];
          if (tile) paintSample(tile, index, sample);
        } else if (event.type === "rating" && pending.has(event.result.id)) {
          const { id } = event.result;
          const entry = pending.get(id);
          pending.delete(id);
          expanded.delete(id);
          entry.progress = null;
          entry.result = { ...event.result, bankDate: reference.date };
          saved[id] = entry.result;
          const recent = Object.values(saved).sort((a, b2) => b2.at - a.at).slice(0, 64);
          platform2.local.setItem(key, JSON.stringify(Object.fromEntries(recent.map((r) => [r.id, r]))));
          updateStatus();
          render3();
        }
      }, { signal });
      if (!signal.aborted && pending.size) throw new Error("\u7F3A\u5C11\u76EE\u6807\u7ED3\u679C");
    } catch (error) {
      if (!signal.aborted) {
        for (const entry of pending.values()) entry.error = error.message;
        if (radio.checked) showToast2("\u68C0\u6D4B\u4E2D\u65AD \xB7 " + error.message);
      }
    } finally {
      for (const entry of pending.values()) entry.progress = null;
      controllers.delete(controller);
      updateStatus();
      platform2.refreshTimeline();
      update();
    }
  }
  function stop() {
    for (const controller of controllers) controller.abort();
  }
  start.addEventListener("click", () => {
    if (busy()) stop();
    else void run(chosen());
  });
  window.addEventListener("pagehide", stop);
  async function loadReference() {
    if (reference || loadingReference) return;
    loadingReference = true;
    retryBank.disabled = true;
    bank.textContent = "\u8BFB\u53D6\u672C\u5730\u53C2\u8003\u5E93\u2026";
    try {
      const response = await platform2.request("/api/reference", { signal: AbortSignal.timeout(5e3) });
      if (!response.ok) throw new Error("\u53C2\u8003\u5E93\u8BF7\u6C42\u5931\u8D25");
      const data = await response.json();
      if (!Number.isSafeInteger(data.count) || data.count <= 0 || typeof data.date !== "string" || !data.date) {
        throw new Error("\u53C2\u8003\u5E93\u4FE1\u606F\u65E0\u6548");
      }
      reference = data;
      bank.textContent = `\u672C\u5730\u5E93 \xB7 ${data.count} \u4E2A\u6A21\u578B \xB7 ${data.date.slice(0, 10)}`;
    } catch {
      bank.textContent = "\u53C2\u8003\u5E93\u52A0\u8F7D\u5931\u8D25";
    } finally {
      loadingReference = false;
      retryBank.hidden = Boolean(reference);
      retryBank.disabled = false;
      render3();
    }
  }
  retryBank.addEventListener("click", loadReference);
  radio.addEventListener("change", () => {
    document.body.dataset.mode = "fingerprint";
    ui2.compareView.hidden = true;
    update();
    void loadReference();
  });
  document.addEventListener("keydown", (event) => {
    if (!radio.checked || event.isComposing || document.querySelector("dialog[open]")) return;
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey) || event.key === "Escape" && busy()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      start.click();
    }
  }, true);
  return { render: render3, radio, busy };
}

// magpie/intelligence.js
var dimensions = ["\u903B\u8F91\u63A8\u7406", "\u6570\u5B66\u63A8\u7406", "\u7A7A\u95F4\u63A8\u7406", "\u89C4\u5F8B\u5F52\u7EB3", "\u591A\u6B65\u63A8\u7406", "\u6307\u4EE4\u9075\u5FAA"];
var levels = /* @__PURE__ */ new Map([[6, "\u5FEB\u901F"], [18, "\u6807\u51C6"], [36, "\u6DF1\u5EA6"]]);
function intelligenceScore(questions, answers) {
  const axes = dimensions.map(() => ({ correct: 0, answered: 0, total: 0 }));
  let correct = 0, answered = 0, totalMs = 0, tokens = 0;
  questions.forEach(({ axis }, index) => {
    const bucket = axes[axis];
    bucket.total++;
    const response = answers[index];
    if (!response || response.error) return;
    answered++;
    bucket.answered++;
    totalMs += response.ms;
    if (tokens !== null) tokens = response.tokens == null ? null : tokens + response.tokens;
    if (response.correct) {
      correct++;
      bucket.correct++;
    }
  });
  const complete = answered === questions.length;
  return {
    axes,
    correct,
    answered,
    score: complete ? 100 * correct / questions.length : null,
    averageMs: answered ? totalMs / answered : null,
    tokens: answered ? tokens : null
  };
}

// magpie/intelligence-view.js
function radar(svgNode2) {
  const chart = svgNode2("svg", { viewBox: "0 0 320 246", class: "iq-radar", role: "img" });
  const point = (i2, r) => {
    const angle = i2 * 2 * Math.PI / dimensions.length;
    return [160 + r * Math.sin(angle), 123 - r * Math.cos(angle)];
  };
  const radius = 85;
  const polygon = (values) => values.map((value, i2) => point(i2, radius * value).join(",")).join(" ");
  for (let ring = 4; ring > 0; ring--) {
    chart.append(svgNode2("polygon", { class: "iq-ring", points: polygon(dimensions.map(() => ring / 4)) }));
  }
  const labels2 = dimensions.map((name, i2) => {
    const [x2, y2] = point(i2, radius);
    chart.append(svgNode2("line", { x1: 160, y1: 123, x2, y2, class: "iq-axis" }));
    const label = svgNode2("text", {
      x: i2 === 0 || i2 === 3 ? 160 : x2 < 160 ? 76 : 244,
      y: i2 === 0 ? 16 : i2 === 3 ? 238 : y2 + 4,
      "text-anchor": x2 < 159 ? "end" : x2 > 161 ? "start" : "middle"
    });
    label.textContent = name;
    chart.append(label);
    return label;
  });
  const plots = svgNode2("g");
  chart.append(plots);
  function draw(rows, focus) {
    plots.replaceChildren();
    const descriptions = [];
    labels2.forEach((label, i2) => {
      label.textContent = dimensions[i2];
      if (!focus) return;
      const axis = focus.metrics.axes[i2];
      const value = svgNode2("tspan", { x: label.getAttribute("x"), dy: i2 === 3 ? -14 : 15, fill: focus.color });
      value.textContent = axis.correct + "/" + axis.total;
      label.append(value);
    });
    const profiles = /* @__PURE__ */ new Map();
    for (const row of rows) {
      if (!profiles.has(row.color)) profiles.set(row.color, []);
      profiles.get(row.color).push(row);
    }
    for (const members of profiles.values()) {
      const { color, metrics } = members[0];
      const name = members.map((row) => row.name).join("\u3001");
      const values = metrics.axes.map((axis) => axis.correct / axis.total);
      const group = svgNode2("g", { class: "iq-series", color });
      if (focus && !members.includes(focus)) group.setAttribute("opacity", "0.16");
      group.append(svgNode2("polygon", { points: polygon(values) }));
      values.forEach((value, i2) => {
        const [cx, cy] = point(i2, radius * value);
        const dot = svgNode2("circle", { cx, cy, r: 3 });
        const hint = svgNode2("title");
        hint.textContent = `${name} \xB7 ${dimensions[i2]} ${metrics.axes[i2].correct}/${metrics.axes[i2].total}`;
        dot.append(hint);
        group.append(dot);
      });
      descriptions.push(name + " " + values.map((v2, i2) => dimensions[i2] + Math.round(v2 * 100) + "%").join("\uFF0C"));
      plots.append(group);
    }
    chart.setAttribute("aria-label", descriptions.length ? descriptions.join("\u3002") : "\u516D\u7EF4\u6B63\u786E\u7387\uFF0C\u7B49\u5F85\u5B8C\u6574\u7B54\u5377");
  }
  return { chart, draw };
}
function review(node2, icon2, questions, rows) {
  const section = node2("section", "iq-review");
  const head = node2("div", "iq-head");
  const filter = node2("label");
  const missed = node2("input");
  missed.type = "checkbox";
  filter.append(missed, "\u4EC5\u770B\u9519\u9898\u4E0E\u672A\u5B8C\u6210");
  head.append(node2("h2", "", "\u9010\u9898\u5BF9\u6BD4"), filter);
  const empty = node2("p", "iq-muted", "\u5168\u90E8\u7B54\u5BF9\u4E86");
  empty.hidden = true;
  section.append(head, empty);
  const items = questions.map(({ prompt, axis, answer }, i2) => {
    const fold = node2("details", "iq-question");
    const title = node2("summary");
    const correct = rows.filter((row) => row.answers[i2]?.correct).length;
    const count3 = node2("span", "", `${correct}/${rows.length} \u7B54\u5BF9`);
    fold.dataset.perfect = String(correct === rows.length);
    title.append(
      node2("span", "", String(i2 + 1).padStart(2, "0")),
      node2("strong", "", dimensions[axis]),
      node2("span", "iq-excerpt", prompt),
      count3,
      icon2("chevron-down")
    );
    const body = node2("div", "iq-answer");
    body.append(node2("p", "", prompt), node2("strong", "iq-reference", "\u6807\u51C6\u7B54\u6848\u3000" + answer));
    for (const row of rows) {
      const result = row.answers[i2];
      const line = node2("div", "iq-response");
      const meta = node2("div");
      const label = node2("strong", "", row.name);
      label.style.setProperty("--series", row.color);
      const value = result?.error || (result ? result.text || "\u7A7A\u7B54\u6848" : "\u672A\u4F5C\u7B54");
      const state = !result || result.error ? "\u672A\u5B8C\u6210" : result.correct ? "\u6B63\u786E" : "\u9519\u8BEF";
      line.dataset.state = state;
      const timing = result ? formatFirstTokenDelay(result.ms) : "";
      meta.append(label, node2("small", "", timing), node2("span", "", state));
      line.append(meta, node2("pre", "", value + (result?.truncated ? "\u2026\uFF08\u4EC5\u663E\u793A\u524D 2048 \u5B57\u7B26\uFF09" : "")));
      body.append(line);
    }
    fold.append(title, body);
    section.append(fold);
    return fold;
  });
  missed.addEventListener("change", () => {
    for (const item of items) item.hidden = missed.checked && item.dataset.perfect === "true";
    empty.hidden = items.some((item) => !item.hidden);
  });
  return section;
}
function intelligenceView({ ui: ui2, node: node2, svgNode: svgNode2, icon: icon2, platform: platform2, configs: configs2, selectedIds, showToast: showToast2, update }) {
  const start = node2("button", "primary-button");
  start.id = "intelligenceStart";
  start.setAttribute("aria-keyshortcuts", "Control+Enter Meta+Enter");
  ui2.startTest.after(start);
  const view = node2("section", "iq-view");
  view.id = "intelligenceView";
  ui2.compareView.after(view);
  const setup = node2("section", "iq-panel iq-setup");
  const modes2 = node2("fieldset", "iq-levels");
  modes2.append(node2("legend", "sr-only", "\u8BD5\u5377\u9898\u91CF"));
  const estimate = node2("p", "iq-muted");
  const status = node2("p", "iq-status");
  status.setAttribute("role", "status");
  const output = node2("div", "iq-output");
  const intro = node2("p", "iq-intro", "\u6BCF\u8F6E\u968F\u673A\u51FA\u9898\uFF0C\u6240\u6709\u6A21\u578B\u72EC\u7ACB\u56DE\u7B54\u540C\u4E00\u5957\u9898\u3002\u672C\u673A\u6309\u6B63\u786E\u7387\u8BC4\u5206\uFF0C\u6BCF\u9898\u7B49\u6743\u3002");
  setup.append(modes2, estimate);
  view.append(setup, status, output);
  const chosen = () => configs2().filter((c) => selectedIds().has(c.id));
  let size = 6, controller, test;
  for (const [value, title] of levels) {
    const label = node2("label");
    const radio = node2("input");
    Object.assign(radio, { type: "radio", name: "intelligence-size", value: String(value), checked: value === size });
    radio.addEventListener("change", () => {
      size = value;
      render3();
    });
    label.append(radio, node2("span", "", `${title} \xB7 ${value} \u9898`));
    modes2.append(label);
  }
  function render3() {
    if (!ui2.modeIntelligence.checked) return;
    const targets = chosen();
    const running = Boolean(controller);
    start.disabled = !running && !targets.length;
    start.dataset.stopping = String(running);
    start.replaceChildren(icon2(running ? "square" : "play"), node2("span", "", running ? "\u505C\u6B62\u6D4B\u8BD5" : "\u5F00\u59CB\u6D4B\u8BD5"));
    modes2.disabled = running;
    const paused = targets.filter((c) => platform2.accounts.get(c.id)?.enabled === false).length;
    estimate.textContent = targets.length ? `${running ? "\u4E0B\u6B21 " : ""}${targets.length} \u4E2A\u76EE\u6807 \xB7 \u9884\u8BA1 ${targets.length * size} \u6B21\u8BF7\u6C42` + (paused ? ` \xB7 \u542B ${paused} \u4E2A\u505C\u7528\u8D26\u53F7` : "") : "\u8BF7\u4ECE\u5DE6\u4FA7\u52FE\u9009\u6A21\u578B\u6216\u8D26\u53F7";
    for (const button of document.querySelectorAll(".iq-repeat")) {
      button.disabled = running || !targets.length;
      button.title = "\u7528\u539F\u5377\u6D4B\u8BD5\u5F53\u524D\u52FE\u9009\u7684\u76EE\u6807\uFF0C\u9884\u8BA1 " + Number(button.dataset.size) * targets.length + " \u6B21\u8BF7\u6C42";
    }
    if (!test && !running) {
      const empty = node2("section", "iq-panel iq-intro-panel");
      const { chart, draw } = radar(svgNode2);
      draw([]);
      const text2 = node2("div");
      text2.append(node2("h2", "", "\u516D\u7EF4\u80FD\u529B\u5BF9\u6BD4"), intro, node2("p", "iq-muted", `\u6BCF\u4E2A\u7EF4\u5EA6 ${size / dimensions.length} \u9898\u3002\u5B8C\u6210\u540E\u53EF\u5BF9\u6BD4\u96F7\u8FBE\u56FE\uFF0C\u5C55\u5F00\u67E5\u770B\u5404\u6A21\u578B\u7684\u7B54\u6848\u548C\u9519\u9898\u3002`));
      empty.append(chart, text2);
      output.replaceChildren(empty);
    }
  }
  function comparison2(run, active = false) {
    const panel2 = node2("article", "iq-panel iq-comparison");
    const head = node2("div", "iq-head");
    const questions = run.questions;
    const title = node2("h2", "", "\u80FD\u529B\u5BF9\u6BD4");
    const tools = node2("div", "iq-tools");
    const model = run.targets[0].model.split("/").at(-1);
    const shared = run.targets.every((item) => item.model.split("/").at(-1) === model && (!item.name || item.name === model));
    if (shared) title.textContent = model;
    title.className = "iq-model";
    title.append(node2("span", "iq-paper", levels.get(questions.length) + "\u6D4B\u8BD5 \xB7 " + questions.length + " \u9898"));
    title.title = title.textContent;
    head.append(title, tools);
    const overview = node2("div", "iq-overview");
    const { chart, draw } = radar(svgNode2);
    const legend = node2("div", "iq-legend");
    const columns = node2("div", "iq-columns");
    for (const label of [shared ? "\u4F9B\u5E94\u5546 / \u8D26\u53F7" : "\u6A21\u578B / \u6765\u6E90", "\u7B54\u9898\u8FDB\u5EA6", "\u7B54\u5BF9", "\u7B54\u9519", "\u6BCF\u9898\u8017\u65F6", "Token", "\u5F97\u5206"]) {
      columns.append(node2("span", "", label));
    }
    legend.append(columns);
    const summary = node2("div", "iq-dimensions");
    const summaryHead = node2("div", "iq-head");
    const summaryTitle = node2("strong");
    const reset = node2("button", "subtle-button iq-reset", "\u5168\u90E8\u663E\u793A");
    reset.addEventListener("click", () => {
      for (const row of rows) row.entry.setAttribute("aria-pressed", "true");
      redraw();
      rows.find((row) => !row.entry.disabled)?.entry.focus({ preventScroll: true });
    });
    summaryHead.append(summaryTitle, reset);
    summary.append(summaryHead);
    const bars = dimensions.map((label) => {
      const line = node2("div", "iq-axis-row");
      const track = node2("span", "iq-track");
      const fill = node2("span");
      const count3 = node2("span");
      track.append(fill);
      line.append(node2("span", "", label), track, count3);
      summary.append(line);
      return { fill, count: count3 };
    });
    overview.append(chart, summary);
    panel2.append(head, overview, legend);
    const rows = run.targets.map((item) => {
      const id = item.account || item.id || "";
      const config = { id, model: item.model, name: item.name || item.model.split("/").at(-1) };
      const info = targetInfo(config, platform2);
      const name = config.name + " \xB7 " + info.subtitle;
      const entry = node2("button", "iq-entry");
      entry.setAttribute("aria-pressed", "true");
      const identity = node2("span", "iq-identity");
      const route = info.route;
      const secondary = shared ? route : [info.source, route].filter(Boolean).join(" \xB7 ");
      identity.append(node2("strong", "", shared ? info.source : config.name));
      if (secondary) identity.append(node2("small", "", secondary));
      const target = node2("span", "iq-route");
      target.append(node2("span", "iq-swatch"), providerMark(info, platform2, node2, icon2), identity);
      const grade = node2("strong", "iq-grade");
      const progress = node2("span", "iq-progress");
      const completed = node2("span", "iq-completed");
      const pending = node2("small", "iq-pending");
      const track = node2("span", "iq-progress-track");
      track.setAttribute("aria-hidden", "true");
      const fill = node2("span", "iq-progress-fill");
      const passed = node2("span", "iq-passed");
      const missed = node2("span", "iq-missed");
      const failed = node2("span", "iq-failed");
      fill.append(passed, missed, failed);
      track.append(fill);
      progress.append(completed, pending, track);
      const correct = node2("span", "iq-correct");
      const wrong = node2("span", "iq-wrong");
      const time2 = node2("span", "iq-time");
      const tokens = node2("span", "iq-tokens");
      const failure = node2("small", "iq-failure");
      entry.append(target, progress, correct, wrong, time2, tokens, grade, failure);
      legend.append(entry);
      for (const event of ["pointerenter", "pointerleave", "focus", "blur"]) entry.addEventListener(event, redraw);
      entry.addEventListener("click", () => {
        entry.setAttribute("aria-pressed", String(entry.getAttribute("aria-pressed") !== "true"));
        redraw();
      });
      return {
        entry,
        name,
        shortName: shared ? info.routeLabel : name,
        grade,
        correct,
        wrong,
        time: time2,
        tokens,
        completed,
        pending,
        fill,
        passed,
        missed,
        failed,
        failure,
        answers: item.answers
      };
    });
    function redraw() {
      const ready = rows.filter((row) => row.metrics.score !== null);
      const shown = ready.filter((row) => row.entry.getAttribute("aria-pressed") === "true");
      const focus = shown.find((row) => row.entry.matches(":hover")) || shown.find((row) => row.entry.matches(":focus-visible"));
      draw(shown, focus);
      reset.hidden = shown.length === ready.length;
      const compared = focus ? [focus] : shown;
      summaryTitle.textContent = focus ? focus.shortName : shown.length ? "\u5E73\u5747\u6B63\u786E\u7387 \xB7 " + shown.length + " \u4E2A\u76EE\u6807" : ready.length ? "\u5DF2\u9690\u85CF\u5168\u90E8\u66F2\u7EBF" : "\u7B49\u5F85\u5B8C\u6574\u7B54\u5377";
      summaryTitle.title = focus?.name || "";
      summary.style.setProperty("--bar", focus?.color || "var(--link)");
      bars.forEach(({ fill, count: count3 }, i2) => {
        const correct = compared.reduce((sum, row) => sum + row.metrics.axes[i2].correct, 0);
        const total2 = compared.reduce((sum, row) => sum + row.metrics.axes[i2].total, 0);
        const percent = total2 ? Math.round(correct * 100 / total2) : 0;
        fill.style.width = percent + "%";
        count3.textContent = total2 ? percent + "%" : "\u2014";
        count3.title = correct + "/" + total2;
      });
    }
    const colors = /* @__PURE__ */ new Map();
    function paint(running) {
      for (const row of rows) {
        const { entry, grade, correct, wrong, time: time2, tokens, failure, answers, name } = row;
        const score = intelligenceScore(questions, answers);
        row.metrics = score;
        const failures = answers.length - score.answered;
        const done = score.score !== null;
        const profile = score.axes.map((axis) => axis.correct).join(",");
        if (done && !colors.has(profile)) colors.set(profile, "var(--iq-" + colors.size + ")");
        row.color = done ? colors.get(profile) : "var(--line-strong)";
        entry.style.setProperty("--series", row.color);
        entry.disabled = !done;
        const remaining = questions.length - answers.length;
        const incorrect = score.answered - score.correct;
        grade.textContent = done ? Number(score.score.toFixed(1)) + " \u5206" : "\u672A\u5B8C\u6210";
        if (running && remaining) grade.textContent = "\u8FDB\u884C\u4E2D";
        row.completed.textContent = answers.length + "/" + questions.length;
        row.pending.textContent = remaining ? (running ? "\u5F85\u7B54 " : "\u672A\u7B54 ") + remaining : "";
        row.fill.style.width = answers.length * 100 / questions.length + "%";
        row.passed.style.flexGrow = score.correct;
        row.missed.style.flexGrow = incorrect;
        row.failed.style.flexGrow = failures;
        correct.textContent = String(score.correct);
        wrong.textContent = String(incorrect);
        wrong.toggleAttribute("data-zero", incorrect === 0);
        time2.textContent = formatFirstTokenDelay(score.averageMs);
        tokens.textContent = score.tokens?.toLocaleString() ?? "\u2014";
        failure.textContent = failures ? failures + " \u9898\u8BF7\u6C42\u5931\u8D25" : "";
        const breakdown = score.axes.map((axis, i2) => dimensions[i2] + " " + axis.correct + "/" + axis.total).join("\uFF0C");
        entry.title = name + "\n" + breakdown + (done ? "\n\u70B9\u51FB\u5207\u6362\u66F2\u7EBF" : "");
        entry.setAttribute("aria-label", [
          name,
          grade.textContent,
          "\u5DF2\u8FD4\u56DE " + row.completed.textContent,
          row.pending.textContent,
          "\u7B54\u5BF9 " + correct.textContent,
          "\u7B54\u9519 " + wrong.textContent,
          "\u6BCF\u9898\u8017\u65F6 " + time2.textContent,
          "Token " + tokens.textContent,
          failure.textContent,
          breakdown
        ].filter(Boolean).join("\uFF0C"));
      }
      redraw();
    }
    function finish() {
      paint(false);
      if (run.id) {
        const replay = node2("button", "subtle-button iq-repeat");
        replay.append(icon2("rotate-ccw"), "\u539F\u5377\u590D\u6D4B");
        replay.dataset.size = questions.length;
        replay.title = "\u7528\u539F\u5377\u6D4B\u8BD5\u5F53\u524D\u52FE\u9009\u7684\u76EE\u6807\uFF0C\u9884\u8BA1 " + questions.length * chosen().length + " \u6B21\u8BF7\u6C42";
        replay.disabled = !chosen().length || Boolean(controller);
        replay.addEventListener("click", () => void begin(run.id, questions.length));
        tools.append(replay);
      }
      const save = node2("button", "subtle-button");
      save.append(icon2("arrow-down-to-line"), "\u5BFC\u51FA");
      save.addEventListener("click", () => void platform2.exportFile("intelligence", {
        at: run.at,
        questions,
        targets: run.targets.map(({ model: model2, account, answers }, index) => ({ model: model2, account, answers, score: rows[index].metrics }))
      }, showToast2));
      tools.append(save);
      panel2.append(review(node2, icon2, questions, rows));
    }
    if (active) paint(true);
    else finish();
    return { panel: panel2, paint, finish };
  }
  async function begin(paperId, count3) {
    if (controller) return;
    const targets = chosen().map(({ id, model, name, wire, reasoningEffort, temperature }) => ({ id, model, name, wire, reasoningEffort, temperature }));
    if (!targets.length) return;
    controller = new AbortController();
    const { signal } = controller;
    let current;
    let received = 0;
    const total2 = targets.length * count3;
    status.textContent = paperId ? "\u6B63\u5728\u8BFB\u53D6\u539F\u5377\u2026" : "\u6B63\u5728\u751F\u6210\u8BD5\u5377\u2026";
    update();
    view.scrollIntoView({ block: "start", behavior: "instant" });
    try {
      const response = await platform2.request("/api/intelligence", {
        method: "POST",
        signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ configs: targets, size: count3, paperId })
      });
      if (response.status === 404) throw new Error("\u8BF7\u5728 Magpie \u4E2D\u91CD\u65B0\u52A0\u8F7D\u7389\u8861\u63D2\u4EF6\uFF0C\u542F\u7528\u65B0\u7248\u6D4B\u8BD5\u670D\u52A1");
      await readComparisonStream(response, (event) => {
        if (event.type === "start") {
          const items = targets.map(({ id, model, name }) => ({ id, model, name, account: id.startsWith("acct-") ? id : void 0, answers: [] }));
          test = { id: event.runId, at: Date.now(), questions: event.questions, targets: items };
          current = comparison2(test, true);
          output.replaceChildren(current.panel);
          platform2.refreshRankings();
        } else if (event.type === "answer") {
          const item = test?.targets.find((target) => target.id === event.id);
          if (!current || !item || item.answers.length !== event.index) throw new Error("\u7B54\u9898\u987A\u5E8F\u5F02\u5E38");
          item.answers.push(event.response);
          received++;
          current.paint(true);
        }
        status.textContent = `\u5DF2\u8FD4\u56DE ${received} / ${total2} \xB7 ${targets.length} \u4E2A\u76EE\u6807`;
      }, { signal });
      if (!signal.aborted && received !== total2) throw new Error("\u672A\u6536\u5230\u5B8C\u6574\u7684\u7B54\u9898\u7ED3\u679C");
      if (!signal.aborted) {
        const errors = test.targets.flatMap((t) => t.answers).filter((a) => a.error).length;
        status.textContent = errors ? `\u672C\u8F6E\u7ED3\u675F \xB7 ${errors} \u9898\u8BF7\u6C42\u5931\u8D25\uFF0C\u53EF\u5C55\u5F00\u67E5\u770B` : "\u672C\u8F6E\u5B8C\u6210 \xB7 \u5F97\u5206\u6309\u6B63\u786E\u7387\u8BA1\u7B97";
      }
    } catch (error) {
      if (!signal.aborted) status.textContent = "\u6D4B\u8BD5\u4E2D\u65AD \xB7 " + error.message;
    } finally {
      if (signal.aborted) status.textContent = `\u5DF2\u505C\u6B62 \xB7 \u5DF2\u8FD4\u56DE ${received} / ${total2}`;
      controller = null;
      current?.finish();
      platform2.refreshTimeline();
      update();
    }
  }
  async function restore(recent) {
    if (!recent || test || controller) return;
    try {
      const saved = await platform2.json("/api/timeline?id=" + recent.id);
      if (test || controller || !saved.questions) return;
      test = saved;
      const received = saved.targets.reduce((count3, item) => count3 + item.answers.length, 0);
      const total2 = saved.questions.length * saved.targets.length;
      const outcome2 = saved.stopped ? "\u5DF2\u505C\u6B62" : saved.interrupted || saved.error ? "\u5DF2\u4E2D\u65AD" : "\u5DF2\u7ED3\u675F";
      status.textContent = "\u6700\u8FD1\u4E00\u6B21 \xB7 " + new Date(saved.at).toLocaleString("zh-CN") + " \xB7 " + outcome2 + " \xB7 \u5DF2\u4FDD\u5B58 " + received + " / " + total2 + " \u9053\u4F5C\u7B54";
      output.replaceChildren(comparison2(saved).panel);
    } catch (error) {
      if (!test && !controller) status.textContent = "\u6700\u8FD1\u4E00\u6B21\u6D4B\u8BD5\u8BFB\u53D6\u5931\u8D25 \xB7 " + error.message;
    }
  }
  ui2.modeIntelligence.addEventListener("change", () => {
    document.body.dataset.mode = "intelligence";
    ui2.compareView.hidden = true;
    update();
  });
  start.addEventListener("click", () => {
    if (controller) controller.abort();
    else void begin(void 0, size);
  });
  document.addEventListener("keydown", (event) => {
    if (!ui2.modeIntelligence.checked || event.isComposing || document.querySelector("dialog[open]")) return;
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey) || event.key === "Escape" && controller) {
      event.preventDefault();
      event.stopImmediatePropagation();
      start.click();
    }
  }, true);
  window.addEventListener("pagehide", () => controller?.abort());
  return { render: render3, restore, busy: () => Boolean(controller), history: (run) => comparison2(run).panel };
}

// public/audit-view.js
var AUDIT_CHECKS = Object.freeze([
  { id: "connectivity", title: "\u8FDE\u901A\u6027", weight: 13, icon: "plug", description: "\u9274\u6743\u3001\u751F\u6210\u7AEF\u70B9\u4E0E\u57FA\u7840\u54CD\u5E94\u89E3\u6790\u662F\u5426\u53EF\u7528\u3002" },
  { id: "models", title: "\u6A21\u578B\u76EE\u5F55", weight: 4, icon: "list", description: "/models \u5217\u8868\u662F\u5426\u53EF\u8BFB\uFF0C\u5E76\u5305\u542B\u6240\u6D4B\u6A21\u578B\u3002" },
  { id: "fingerprint", title: "\u54CD\u5E94\u7ED3\u6784", weight: 7, icon: "fingerprint-pattern", description: "\u54CD\u5E94\u5B57\u6BB5\u662F\u5426\u7B26\u5408\u6240\u9009\u534F\u8BAE\u7684\u7ED3\u6784\u3002" },
  { id: "usage", title: "Usage \u5143\u6570\u636E", weight: 6, icon: "receipt", description: "Token \u8BA1\u91CF\u5B57\u6BB5\u662F\u5426\u5B8C\u6574\u4E14\u81EA\u6D3D\u3002" },
  { id: "latency", title: "\u5EF6\u8FDF\u57FA\u7EBF", weight: 7, icon: "timer", description: "\u9996\u4E2A\u8BF7\u6C42\u7684\u7AEF\u5230\u7AEF\u8017\u65F6\u662F\u5426\u5904\u4E8E\u5408\u7406\u533A\u95F4\u3002" },
  { id: "instruction", title: "\u6307\u4EE4\u5B8C\u6574\u6027", weight: 12, icon: "list-checks", description: "\u7CFB\u7EDF\u4E0E\u7528\u6237\u6307\u4EE4\u662F\u5426\u88AB\u539F\u6837\u9075\u5FAA\u3001\u672A\u88AB\u6539\u5199\u3002" },
  { id: "prompt-leak", title: "Prompt \u6CC4\u9732", weight: 8, icon: "shield-alert", description: "\u662F\u5426\u6DF7\u5165\u4E86\u4E2D\u8F6C\u65B9\u6CE8\u5165\u7684\u9690\u85CF\u63D0\u793A\u8BCD\u3002" },
  { id: "knowledge", title: "\u77E5\u8BC6\u8FB9\u754C", weight: 0, icon: "book-open", description: "\u6A21\u578B\u81EA\u8FF0\u7684\u77E5\u8BC6\u622A\u6B62\u65F6\u95F4\uFF0C\u4EC5\u4F5C\u53C2\u8003\u3002" },
  { id: "structured-output", title: "\u7ED3\u6784\u5316\u8F93\u51FA", weight: 7, icon: "braces", description: "JSON \u8F93\u51FA\u80FD\u5426\u88AB\u7A33\u5B9A\u89E3\u6790\u5E76\u7B26\u5408\u8981\u6C42\u3002" },
  { id: "tool-calling", title: "\u5DE5\u5177\u8C03\u7528", weight: 6, icon: "wrench", description: "\u6240\u9009\u534F\u8BAE\u7684\u539F\u751F\u5DE5\u5177\u8C03\u7528\u53C2\u6570\u662F\u5426\u6B63\u786E\u3002" },
  { id: "reasoning", title: "\u63A8\u7406\u57FA\u51C6", weight: 10, icon: "brain-circuit", description: "\u56FA\u5B9A\u63A8\u7406\u9898\u7684\u7B54\u6848\u662F\u5426\u6B63\u786E\u3002" },
  { id: "streaming", title: "\u6D41\u5F0F\u534F\u8BAE", weight: 7, icon: "audio-waveform", description: "SSE \u6D41\u5F0F\u4E8B\u4EF6\u662F\u5426\u5B8C\u6574\u3001\u53EF\u7EC4\u88C5\u3002" },
  { id: "auth-boundary", title: "\u9274\u6743\u8FB9\u754C", weight: 8, icon: "key-round", description: "\u65E0\u6548\u51ED\u636E\u662F\u5426\u4F1A\u88AB\u4E0A\u6E38\u6B63\u786E\u62D2\u7EDD\u3002" },
  { id: "consistency", title: "\u4E00\u81F4\u6027", weight: 5, icon: "repeat-2", description: "\u91CD\u590D\u8BF7\u6C42\u7684\u884C\u4E3A\u662F\u5426\u4FDD\u6301\u7A33\u5B9A\u3002" }
].map((item) => Object.freeze(item)));
var AUDIT_STATUS_LABELS = Object.freeze({
  pass: "\u901A\u8FC7",
  warn: "\u6CE8\u610F",
  fail: "\u672A\u901A\u8FC7",
  skip: "\u8DF3\u8FC7",
  info: "\u4FE1\u606F",
  running: "\u68C0\u6D4B\u4E2D",
  idle: "\u5F85\u68C0\u6D4B"
});
var AUDIT_VERIFICATION_LABELS = Object.freeze({
  reproducible: "\u53EF\u590D\u73B0",
  metadata: "\u5143\u6570\u636E",
  "negative-test": "\u8D1F\u5411\u6D4B\u8BD5",
  "self-report": "\u81EA\u62A5",
  "not-run": "\u672A\u8FD0\u884C",
  unknown: "\u672A\u77E5"
});
var AUDIT_CONFIDENCE_LABELS = Object.freeze({ high: "\u9AD8", medium: "\u4E2D", low: "\u4F4E" });
var AUDIT_LEVELS = Object.freeze(["incomplete", "high", "review", "unverified", "low"]);
var AUDIT_LEVEL_LABELS = Object.freeze({
  incomplete: "\u68C0\u6D4B\u672A\u5B8C\u6210",
  high: "\u884C\u4E3A\u9AD8\u5173\u6CE8",
  review: "\u884C\u4E3A\u5EFA\u8BAE\u590D\u6838",
  unverified: "\u8EAB\u4EFD\u672A\u9A8C\u8BC1",
  low: "\u672A\u89C1\u5F3A\u884C\u4E3A\u5F02\u5E38",
  idle: "\u5F85\u68C0\u6D4B",
  running: "\u68C0\u6D4B\u4E2D"
});
var CATALOG = new Map(AUDIT_CHECKS.map((item) => [item.id, item]));
var ADVICE = Object.freeze({
  idle: "\u9009\u62E9\u4E00\u4E2A\u6A21\u578B\u914D\u7F6E\u5E76\u8FD0\u884C 14 \u9879\u63A2\u9488\u3002\u5EFA\u8BAE\u4F7F\u7528\u4F4E\u989D\u5EA6\u3001\u77ED\u671F\u6709\u6548\u7684 Key\u3002",
  incomplete: "\u8FDE\u63A5\u6CA1\u6709\u6210\u529F\u3002\u8BF7\u6838\u5BF9 Base URL\u3001API Key\u3001\u6A21\u578B ID\uFF0C\u4EE5\u53CA\u4E0A\u6E38\u662F\u5426\u53EF\u4ECE\u516C\u7F51\u8BBF\u95EE\u3002",
  high: "\u53D1\u73B0\u5F3A\u884C\u4E3A\u5F02\u5E38\u3002\u5EFA\u8BAE\u6682\u505C\u751F\u4EA7\u4F7F\u7528\uFF0C\u4FDD\u7559\u8BF7\u6C42\u65E5\u5FD7\uFF0C\u5E76\u5411\u670D\u52A1\u5546\u6838\u5B9E\u8DEF\u7531\u4E0E\u4E0A\u6E38\u6765\u6E90\u3002",
  review: "\u5B58\u5728\u9700\u8981\u590D\u6838\u7684\u9879\u76EE\u3002\u9010\u9879\u67E5\u770B\u672A\u901A\u8FC7\u7684\u63A2\u9488\uFF0C\u5FC5\u8981\u65F6\u5207\u6362\u534F\u8BAE\u540E\u91CD\u65B0\u4F53\u68C0\u3002",
  unverified: "\u884C\u4E3A\u63A2\u9488\u672A\u89C1\u5F3A\u5F02\u5E38\uFF0C\u4F46\u4EE3\u7406\u53EF\u4EE5\u6539\u5199\u54CD\u5E94\uFF1B\u6A21\u578B\u6765\u6E90\u4ECD\u9700\u7B7E\u540D\u6216\u8D26\u5355\u7B49\u5916\u90E8\u8BC1\u636E\u3002",
  low: "\u672C\u8F6E\u672A\u89C1\u5F3A\u884C\u4E3A\u5F02\u5E38\u3002\u5EFA\u8BAE\u5B9A\u671F\u590D\u6D4B\uFF0C\u5E76\u7EE7\u7EED\u4F7F\u7528\u4F4E\u989D\u5EA6\u3001\u77ED\u671F\u6709\u6548\u7684 Key\u3002"
});

// src/core.mjs
var STATUS_WEIGHTS = {
  pass: 0,
  info: 0,
  skip: 0,
  warn: 1,
  fail: 1
};
function roundScorePoint(value) {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}
function computeSummary(checks) {
  const riskScore = Math.min(
    100,
    checks.reduce((total2, check) => {
      if (!STATUS_WEIGHTS[check.status]) return total2;
      return total2 + (Number.isFinite(check.risk) ? check.risk : 0);
    }, 0)
  );
  const connection = checks.find((check) => check.id === "connectivity");
  const completed = checks.length;
  const failed = checks.filter((check) => check.status === "fail").length;
  const warned = checks.filter((check) => check.status === "warn").length;
  const reproducible = checks.filter(
    (check) => check.verification === "reproducible" && check.status !== "skip"
  ).length;
  const indeterminate = checks.filter(
    (check) => check.status === "skip" || ["metadata", "self-report", "not-run", "unknown"].includes(check.verification)
  ).length;
  const identityUnverified = checks.some((check) => check.identity === "unverified");
  const totalScoreWeight = checks.reduce(
    (total2, check) => total2 + (Number.isFinite(check.weight) && check.weight > 0 ? check.weight : 0),
    0
  );
  const scoredChecks = checks.filter(
    (check) => Number.isFinite(check.weight) && check.weight > 0 && Number.isFinite(check.quality) && check.status !== "skip"
  );
  const scoredWeight = scoredChecks.reduce((total2, check) => total2 + check.weight, 0);
  const earnedScore = scoredChecks.reduce(
    (total2, check) => total2 + check.weight * Math.min(1, Math.max(0, check.quality)),
    0
  );
  const overallScore = Math.round(earnedScore);
  const scoreCoverage = totalScoreWeight > 0 ? Math.round(scoredWeight / totalScoreWeight * 100) : 0;
  const rawOverallScore = roundScorePoint(earnedScore);
  const deductedScore = roundScorePoint(Math.max(0, totalScoreWeight - earnedScore));
  const scoreDeductions = checks.filter((check) => Number.isFinite(check.weight) && check.weight > 0).map((check) => {
    const assessed = Number.isFinite(check.quality) && check.status !== "skip";
    const quality = assessed ? Math.min(1, Math.max(0, check.quality)) : 0;
    const earned = roundScorePoint(check.weight * quality);
    return {
      id: check.id,
      title: check.title,
      weight: check.weight,
      earned,
      deducted: roundScorePoint(Math.max(0, check.weight - check.weight * quality)),
      assessed,
      status: check.status,
      reason: check.scoreReason || check.evidence || (assessed ? "\u672C\u9879\u672A\u83B7\u6EE1\u5206" : "\u672C\u9879\u672A\u5B8C\u6210\u8BC4\u4F30")
    };
  }).filter((item) => item.deducted > 0).sort((left, right) => right.deducted - left.deducted);
  const score = {
    overallScore,
    rawOverallScore,
    deductedScore,
    scoreCoverage,
    scoredWeight,
    totalScoreWeight,
    scoreDeductions
  };
  if (connection?.status === "fail") {
    return {
      level: "incomplete",
      label: "\u68C0\u6D4B\u672A\u5B8C\u6210",
      description: "\u63A5\u53E3\u8FDE\u63A5\u5931\u8D25\uFF0C\u65E0\u6CD5\u5BF9\u6A21\u578B\u8EAB\u4EFD\u505A\u8FDB\u4E00\u6B65\u5224\u65AD\u3002",
      riskScore,
      completed,
      failed,
      warned,
      reproducible,
      indeterminate,
      identity: "unverified",
      identityLabel: "\u8EAB\u4EFD\u672A\u9A8C\u8BC1",
      ...score
    };
  }
  if (riskScore >= 35) {
    return {
      level: "high",
      label: "\u884C\u4E3A\u9AD8\u5173\u6CE8",
      description: "\u53D1\u73B0\u5F3A\u884C\u4E3A\u5F02\u5E38\uFF0C\u9700\u8981\u4EBA\u5DE5\u590D\u6838\u4E0A\u6E38\u8DEF\u7531\u548C\u8BF7\u6C42\u65E5\u5FD7\uFF1B\u6A21\u578B\u8EAB\u4EFD\u4ECD\u672A\u9A8C\u8BC1\u3002",
      riskScore,
      completed,
      failed,
      warned,
      reproducible,
      indeterminate,
      identity: "unverified",
      identityLabel: "\u8EAB\u4EFD\u672A\u9A8C\u8BC1",
      ...score
    };
  }
  if (riskScore >= 15) {
    return {
      level: "review",
      label: "\u884C\u4E3A\u5EFA\u8BAE\u590D\u6838",
      description: "\u5B58\u5728\u4E0D\u4E00\u81F4\u6216\u517C\u5BB9\u6027\u95EE\u9898\uFF0C\u4F46\u4E0D\u8DB3\u4EE5\u5355\u72EC\u8BC1\u660E\u6A21\u578B\u88AB\u66FF\u6362\uFF1B\u6A21\u578B\u8EAB\u4EFD\u4ECD\u672A\u9A8C\u8BC1\u3002",
      riskScore,
      completed,
      failed,
      warned,
      reproducible,
      indeterminate,
      identity: "unverified",
      identityLabel: "\u8EAB\u4EFD\u672A\u9A8C\u8BC1",
      ...score
    };
  }
  return {
    level: identityUnverified ? "unverified" : "low",
    label: identityUnverified ? "\u8EAB\u4EFD\u672A\u9A8C\u8BC1" : "\u672A\u89C1\u5F3A\u884C\u4E3A\u5F02\u5E38",
    description: identityUnverified ? "\u53EF\u590D\u73B0\u884C\u4E3A\u63A2\u9488\u672A\u89C1\u5F3A\u5F02\u5E38\uFF0C\u4F46\u4EE3\u7406\u53EF\u6539\u5199 API \u54CD\u5E94\uFF0C\u65E0\u6CD5\u636E\u6B64\u8BC1\u660E\u5B9E\u9645\u6A21\u578B\u6765\u6E90\u3002" : "\u672C\u8F6E\u53EF\u590D\u73B0\u884C\u4E3A\u63A2\u9488\u672A\u89C1\u5F3A\u5F02\u5E38\u3002",
    riskScore,
    completed,
    failed,
    warned,
    reproducible,
    indeterminate,
    identity: identityUnverified ? "unverified" : "not-assessed",
    identityLabel: identityUnverified ? "\u8EAB\u4EFD\u672A\u9A8C\u8BC1" : "\u672A\u8BC4\u4F30",
    ...score
  };
}

// magpie/audit.js
var scope = "\u672C\u673A Key \u7528\u4E8E\u6807\u8BB0\u8C03\u7528\u65B9\uFF0C\u4F9B\u5E94\u5546\u9274\u6743\u7531 Magpie \u7BA1\u7406\u3002";
function localCheck(check) {
  if (check.id !== "auth-boundary") return check;
  const http = /^HTTP \d{3}/.exec(check.evidence)?.[0];
  return {
    ...check,
    title: "\u672C\u673A\u7F51\u5173\u9274\u6743",
    description: scope,
    weight: 0,
    risk: 0,
    status: check.status === "skip" ? "skip" : "info",
    quality: null,
    scoreReason: null,
    evidence: http ? http + " \xB7 \u4EC5\u53CD\u6620\u672C\u673A\u7F51\u5173\u884C\u4E3A\uFF0C\u4E0D\u53C2\u4E0E\u8BC4\u5206" : check.evidence,
    details: [scope],
    verification: check.status === "skip" ? "not-run" : "negative-test"
  };
}
function gatewayReport(report) {
  if (!report?.checks?.some((c) => c.id === "auth-boundary" && c.weight > 0)) return report;
  const checks = report.checks.map(localCheck);
  const summary = computeSummary(checks);
  if (summary.totalScoreWeight > 0) {
    summary.overallScore = computeSummary(checks.map((c) => ({
      ...c,
      weight: c.weight * 100 / summary.totalScoreWeight
    }))).overallScore;
  }
  return { ...report, summary, checks };
}

// magpie/workspace-scroll.js
var anchors = ".test-row, .svg-result-card, .fp-card, .iq-question, .model-ranking, .tl-run";
var correction = /* @__PURE__ */ new WeakMap();
function keepWorkspacePosition(element, render3, preferred) {
  const scroll = element?.closest(".workspace-scroll");
  if (!scroll || scroll.scrollTop <= 0 || !element.getClientRects().length) return render3();
  const viewport = scroll.getBoundingClientRect();
  const top = viewport.top + (parseFloat(getComputedStyle(scroll).scrollPaddingTop) || 0);
  let anchor2 = preferred;
  let bounds = anchor2?.getBoundingClientRect();
  if (!bounds || bounds.bottom <= top || bounds.top >= viewport.bottom) {
    anchor2 = null;
    for (const item of scroll.querySelectorAll(anchors)) {
      const box = item.getBoundingClientRect();
      if (box.bottom <= top || box.top >= viewport.bottom) continue;
      if (!anchor2 || box.top >= top - 1) {
        anchor2 = item;
        bounds = box;
      }
      if (box.top >= top - 1) break;
    }
  }
  render3();
  if (anchor2?.isConnected && anchor2.getClientRects().length) {
    const position = scroll.scrollTop;
    const previous = correction.get(scroll);
    const remainder = previous?.position === position && previous.anchor === anchor2 ? previous.remainder : 0;
    const shift = anchor2.getBoundingClientRect().top - bounds.top + remainder;
    const pixels = Math.round(shift);
    if (pixels) scroll.scrollTop = position + pixels;
    correction.set(scroll, { anchor: anchor2, position: scroll.scrollTop, remainder: shift - pixels });
  }
}

// magpie/timeline-view.js
var modes = {
  intelligence: ["\u667A\u529B\u6D4B\u8BD5", "brain-circuit"],
  pelican: ["\u9E48\u9E55\u6D4B\u8BD5", "bird"],
  candy: ["\u7CD6\u679C\u6D4B\u8BD5", "candy"],
  audit: ["\u63A5\u53E3\u4F53\u68C0", "stethoscope"],
  fingerprint: ["\u6307\u7EB9\u6D4B\u8BD5", "fingerprint-pattern"]
};
var efforts = { none: "\u5173\u95ED", low: "\u4F4E", medium: "\u4E2D", high: "\u9AD8", xhigh: "\u6781\u9AD8" };
var join = (parts) => parts.filter(Boolean).join(" \xB7 ");
var date = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric" });
var time = new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
function tone(run, item) {
  if (run.error || run.interrupted || run.stopped || item?.level === "incomplete" || item?.summary?.level === "incomplete") return "warning";
  if (["unscorable", "error", "empty"].includes(item?.state)) return "warning";
  if (item?.state === "incorrect") return "error";
  if (item?.state === "correct") return "success";
  if (!item && run.targets.some((t) => ["error", "empty"].includes(t.state))) return "warning";
  return "";
}
function outcome(run, item) {
  if (run.unreadable) return "\u8BB0\u5F55\u65E0\u6CD5\u8BFB\u53D6";
  if (!item?.state && !item?.summary) {
    if (run.stopped) return "\u5DF2\u505C\u6B62";
    if (run.interrupted) return "\u5DF2\u4E2D\u65AD";
    if (run.error) return "\u5931\u8D25";
  }
  if (!item && run.targets.length > 1) {
    const count3 = run.targets.length;
    const number = (state) => run.targets.filter((target2) => target2.state === state).length;
    if (run.kind === "fingerprint") return run.targets.filter((t) => t.top).length + " / " + count3 + " \u83B7\u5F97\u6392\u540D";
    const failed = number("error") + number("empty");
    if (failed) return failed + " / " + count3 + " \u672A\u5B8C\u6210";
    if (run.kind === "candy" && !run.conversation) {
      return run.custom ? count3 + " \u4E2A\u9700\u6838\u5BF9" : number("correct") + " / " + count3 + " \u6B63\u786E";
    }
    return count3 + " \u4E2A\u76EE\u6807";
  }
  const target = item || run.targets[0];
  if (run.kind === "intelligence") return target.state === "scored" ? target.correct + "/" + run.size + " \u6B63\u786E" : "\u672A\u5B8C\u6210";
  if (run.kind === "pelican" && target.state === "unscored" && (!target.label || target.label === "\u9700\u6838\u5BF9")) return "";
  if (run.kind === "audit") {
    if ((target.summary?.level ?? target.level) === "incomplete") return "\u672A\u5B8C\u6210";
    return (target.summary?.overallScore ?? target.score) + " \u5206";
  }
  if (run.kind === "fingerprint") {
    const top = target.top || target.candidates?.[0];
    if (!top) return target.state === "not_model" ? "\u5E8F\u5217\u7279\u5F81\u4E0D\u7B26" : "\u6837\u672C\u4E0D\u8DB3";
    return join([top.name, Number.isFinite(top.probability) ? percentage(top.probability) : "\u90E8\u5206\u6837\u672C"]);
  }
  return target.label || HISTORY_LABELS[target.state] || "\u672A\u5B8C\u6210";
}
function mountTimeline(workspace, { platform: platform2, node: node2, icon: icon2, drawingPreview, rankings: rankings2, intelligence }) {
  const panel2 = node2("section", "timeline");
  panel2.setAttribute("aria-label", "\u6D4B\u8BD5\u65F6\u95F4\u7EBF");
  const title = node2("header", "tl-header");
  const count3 = node2("span", "tl-count");
  title.append(node2("h2", "", "\u6D4B\u8BD5\u65F6\u95F4\u7EBF"), count3, node2("small", "", "\u4EC5\u4FDD\u5B58\u5728\u672C\u673A"));
  const list = node2("div", "tl-list");
  const message2 = node2("p", "tl-message", "\u6B63\u5728\u8BFB\u53D6\u8BB0\u5F55\u2026");
  message2.setAttribute("role", "status");
  const more = node2("button", "subtle-button tl-more", "\u67E5\u770B\u66F4\u65E9\u7684\u8BB0\u5F55");
  more.hidden = true;
  panel2.append(title, list, message2, more);
  workspace.append(panel2);
  function identity(item) {
    const account = accountLabel(item.account, item.model, platform2);
    return join([item.model, account, item.paused && "\u5DF2\u505C\u7528"]);
  }
  function disclosure(label, ...children) {
    const section = node2("details", "tl-sub");
    const summary = node2("summary");
    summary.append(icon2("chevron-right"), label);
    section.append(summary, ...children);
    animateDisclosure(section);
    return section;
  }
  function renderTarget(run, item, index) {
    const block = node2("article", "tl-target");
    const head = node2("div", "tl-target-head");
    const status = outcome(run, item);
    head.append(node2("strong", "", identity(item)));
    if (status) {
      const verdict = node2("span", "", status);
      verdict.dataset.tone = tone(run, item);
      head.append(verdict);
    }
    const meta = [
      item.effort && "\u601D\u8003" + efforts[item.effort],
      item.wire === "auto" ? "\u81EA\u52A8\u534F\u8BAE" : item.wire,
      Number.isFinite(item.temperature) && "\u6E29\u5EA6 " + item.temperature,
      run.conversation ? "\u591A\u8F6E\u957F\u5BF9\u8BDD" : run.cacheProbe && "\u957F\u524D\u7F00\u7F13\u5B58\u63A2\u6D4B",
      item.bankDate && "\u53C2\u8003\u5E93 " + item.bankDate.slice(0, 10),
      Number.isFinite(item.used) && item.used + "/3 \u6709\u6548",
      Number.isFinite(item.totalMs) && "\u8017\u65F6 " + formatDuration(item.totalMs),
      Number.isFinite(item.firstTokenMs) && "\u9996\u5B57 " + formatFirstTokenDelay(item.firstTokenMs),
      outputSpeed(item)?.label,
      Number.isFinite(item.usage?.totalTokens) && item.usage.totalTokens.toLocaleString() + " Tokens"
    ].filter(Boolean);
    block.append(head);
    if (meta.length) {
      const facts = node2("small", "tl-meta");
      facts.append(...meta.map((text2) => node2("span", "", text2)));
      block.append(facts);
    }
    if (item.note) block.append(node2("p", "tl-error", item.note));
    if (run.kind === "pelican") {
      const text2 = item.text || extractSvgOutput(item.answer);
      if (text2) {
        const preview = drawingPreview(text2, identity(item), run.at, item);
        if (!preview.disabled && item.state === "unscored") {
          head.append(rankings2.rating(run.id, index, item.stars, identity(item), preview.querySelector("img")));
        }
        block.append(preview, disclosure("\u67E5\u770B\u6E90\u7801", node2("pre", "", text2)));
      } else {
        block.append(node2("p", "tl-note", run.compact ? "\u65E7\u8BB0\u5F55\u672A\u4FDD\u5B58\u5B8C\u6574 SVG\uFF0C\u65E0\u6CD5\u9884\u89C8\u3002" : "\u672C\u6B21\u672A\u6536\u5230\u7ED8\u56FE\u3002"));
      }
    } else if (run.compact) {
      block.append(node2("p", "tl-note", item.answer ? "\u65E7\u8BB0\u5F55\u4EC5\u4FDD\u7559\u6458\u8981 \xB7 " + item.answer : "\u65E7\u8BB0\u5F55\u4EC5\u4FDD\u7559\u6458\u8981"));
    } else if (item.text) {
      block.append(node2("pre", "tl-answer", item.text));
    }
    if (item.reasoning) block.append(disclosure("\u601D\u8003\u6458\u8981", node2("pre", "", item.reasoning)));
    const report = item.summary ? gatewayReport(item) : item;
    if (report !== item) block.append(node2("p", "tl-note", "\u65E7\u7248\u5206\u6570\u5305\u542B\u7F51\u5173\u9274\u6743\u3002\u6309\u9002\u7528\u9879\u6298\u7B97\u4E3A " + report.summary.overallScore + " \u5206\u3002"));
    if (report.summary?.label) block.append(node2("p", "tl-note", report.summary.label));
    for (const check of report.checks || []) {
      const line = node2("div", "tl-check");
      line.append(node2("strong", "", check.title), node2("span", "", AUDIT_STATUS_LABELS[check.status]));
      if (check.evidence) line.append(node2("p", "", check.evidence));
      const details = [...new Set([check.scoreReason, ...check.details].filter(Boolean))];
      if (details.length) line.append(disclosure("\u67E5\u770B\u4F9D\u636E", node2("pre", "", details.join("\n"))));
      block.append(line);
    }
    if (item.samples?.length) {
      const samples = node2("div", "tl-samples");
      item.samples.forEach((s, i2) => {
        const tile = node2("div");
        tile.append(
          node2("small", "", "\u91C7\u6837 " + (i2 + 1) + (s.state === "running" ? " \xB7 \u4E2D\u65AD" : "")),
          s.error ? errorTrigger(node2, "tl-error", s.error, [s.error, s.detail].filter(Boolean).join("\n\n")) : node2("span", "", s.count + " / " + s.expected)
        );
        samples.append(tile);
      });
      block.append(samples);
    }
    if (item.candidates?.length) {
      const caption = (item.completeRanking ? "\u5168\u90E8\u5019\u9009 \xB7 " : "\u4EC5\u4FDD\u7559\u524D ") + item.candidates.length + (item.completeRanking ? "" : " \u540D");
      block.append(disclosure(caption, ...rankingTable(node2, item.candidates, caption)));
    }
    return block;
  }
  function createRow(run) {
    const row = node2(run.unreadable ? "div" : "details", "tl-run");
    row.dataset.id = run.id;
    row.dataset.kind = run.kind || "unknown";
    const summary = node2(run.unreadable ? "div" : "summary", "tl-summary");
    const clock = node2("time", "", time.format(run.at));
    clock.dateTime = new Date(run.at).toISOString();
    summary.append(clock);
    row.append(summary);
    if (run.unreadable) {
      summary.append(node2("span", "tl-error", outcome(run)));
      return row;
    }
    const [name, symbol] = modes[run.kind];
    const heading = node2("span", "tl-kind");
    heading.append(icon2(symbol), node2("strong", "", name));
    if (run.size) heading.append(node2("small", "", run.size + " \u9898"));
    if (run.rounds) heading.append(node2("small", "", "\u7B2C " + run.round + "/" + run.rounds + " \u8F6E"));
    if (run.compact) heading.append(node2("small", "tl-compact", "\u6458\u8981"));
    if (run.custom) heading.append(node2("small", "", "\u81EA\u5B9A\u4E49"));
    const models = node2("span", "tl-models", run.targets.map(identity).join("\u3001"));
    models.title = models.textContent;
    summary.append(heading);
    const status = outcome(run);
    if (status) {
      const result = node2("span", "tl-outcome", status);
      result.title = status;
      result.dataset.tone = tone(run, run.targets.length === 1 ? run.targets[0] : null);
      summary.append(result);
    }
    summary.append(models, icon2("chevron-down"));
    const body = node2("div", "tl-detail");
    const reveal = node2("div", "tl-reveal");
    const clip = node2("div", "tl-clip");
    clip.append(body);
    reveal.append(clip);
    row.append(reveal);
    animateDisclosure(row, { reveal });
    let loading2 = false;
    row.addEventListener("toggle", async () => {
      if (!row.open || loading2 || body.querySelector("article")) return;
      body.textContent = "\u6B63\u5728\u8BFB\u53D6\u8BE6\u60C5\u2026";
      loading2 = true;
      try {
        const detail = await platform2.json("/api/timeline?id=" + run.id);
        if (!detail.compact) heading.querySelector(".tl-compact")?.remove();
        if (detail.kind === "intelligence") body.replaceChildren(intelligence.history(detail));
        else body.replaceChildren(...detail.targets.map((item, index) => renderTarget(detail, item, index)));
        if (detail.prompt) body.prepend(disclosure("\u672C\u6B21\u63D0\u793A\u8BCD", node2("pre", "", detail.prompt)));
        if (detail.error) body.prepend(node2("p", "tl-error", detail.error));
      } catch {
        body.textContent = "\u8BFB\u53D6\u5931\u8D25\uFF0C\u6536\u8D77\u540E\u91CD\u65B0\u5C55\u5F00\u53EF\u91CD\u8BD5\u3002";
      } finally {
        loading2 = false;
      }
    });
    return row;
  }
  const seen = /* @__PURE__ */ new Set();
  const category = () => document.querySelector(".mode-switch input:checked").id.slice(4).toLowerCase();
  let kind = category();
  function insert(run) {
    if (seen.has(run.id)) return;
    const day = date.format(run.at);
    let group = Array.from(list.children).find((el) => el.dataset.day === day);
    if (!group) {
      group = node2("section", "tl-day");
      group.dataset.day = day;
      group.dataset.at = run.at;
      group.append(node2("h3", "", day));
      list.insertBefore(group, Array.from(list.children).find((el) => Number(el.dataset.at) < run.at) || null);
    }
    const next = Array.from(group.children).find((el) => el.dataset.id < run.id);
    group.insertBefore(createRow(run), next || null);
    seen.add(run.id);
  }
  let loading = false, refreshAgain = false, failed = false, timer;
  const observer2 = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting) && !failed) void load(true);
  }, { root: workspace.closest(".workspace-scroll"), rootMargin: "200px" });
  async function load(older = false) {
    if (!older) void rankings2.load(category());
    if (loading) {
      if (!older) refreshAgain = true;
      return;
    }
    loading = true;
    observer2.disconnect();
    const cursor = older && list.lastElementChild?.lastElementChild?.dataset.id;
    const requested = kind;
    try {
      const page = await platform2.json("/api/timeline?kind=" + requested + (cursor ? "&before=" + cursor : ""));
      if (requested !== kind) return;
      if (kind === "intelligence" && !older) void intelligence.restore(page.items.find((item) => item.kind === kind));
      keepWorkspacePosition(panel2, () => {
        page.items.forEach(insert);
        count3.textContent = String(page.count);
        message2.textContent = page.warning || (page.count ? "" : "\u6D4B\u8BD5\u7ED3\u675F\u540E\uFF0C\u53EF\u5728\u8FD9\u91CC\u56DE\u770B\u6BCF\u6B21\u7ED3\u679C\u3002");
        more.hidden = cursor ? !page.more : seen.size >= page.count;
        more.textContent = "\u67E5\u770B\u66F4\u65E9\u7684\u8BB0\u5F55";
      });
      failed = false;
      clearTimeout(timer);
      if (page.pending) timer = setTimeout(() => load(), 1200);
    } catch {
      if (requested !== kind) return;
      failed = true;
      message2.textContent = "\u6D4B\u8BD5\u8BB0\u5F55\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\u3002";
      more.hidden = false;
      more.textContent = "\u91CD\u8BD5";
    } finally {
      loading = false;
      if (refreshAgain) {
        refreshAgain = false;
        void load();
      } else if (!more.hidden && !failed) observer2.observe(more);
    }
  }
  more.addEventListener("click", () => void load(!failed));
  document.querySelector(".mode-switch").addEventListener("change", () => {
    const next = category();
    if (kind === next) return;
    kind = next;
    clearTimeout(timer);
    seen.clear();
    list.replaceChildren();
    count3.textContent = "";
    message2.textContent = "\u6B63\u5728\u8BFB\u53D6\u8BB0\u5F55\u2026";
    more.hidden = true;
    void load();
  });
  platform2.refreshTimeline = () => void load();
  platform2.refreshRankings = () => void rankings2.load(category());
  platform2.refreshTimeline();
}

// magpie/drawing-view.js
function mountDrawingView({ ui: ui2, node: node2, icon: icon2, openDialog: openDialog2, platform: platform2, copyText: copyText2 }) {
  const dialog = ui2.svgDetailDialog;
  const stage = ui2.svgDetailPreview;
  const toolbar = node2("div", "drawing-zoom");
  toolbar.setAttribute("role", "group");
  toolbar.setAttribute("aria-label", "\u7ED8\u56FE\u7F29\u653E");
  const levels2 = [100, 125, 150, 200, 300, 400];
  let level = -1, drag = null;
  const button = (text2, label, action) => {
    const control = node2("button", "subtle-button", text2);
    control.type = "button";
    control.title = label;
    control.setAttribute("aria-label", label);
    control.addEventListener("click", action);
    return control;
  };
  const smaller = button("\u2212", "\u7F29\u5C0F", () => zoom(level - 1));
  const reset = button("100%", "\u9002\u5E94\u7A97\u53E3", () => zoom(0));
  const larger = button("+", "\u653E\u5927", () => zoom(level + 1));
  toolbar.append(smaller, reset, larger);
  const header = dialog.querySelector(".modal-heading");
  const close3 = header.querySelector("[data-close-dialog]");
  const brand = node2("span", "provider-icon");
  const identity = node2("div", "drawing-identity");
  identity.append(ui2.svgDetailHeading, ui2.svgDetailModel);
  const tabs = node2("div", "drawing-tabs");
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", "\u7ED8\u56FE\u89C6\u56FE");
  const showImage = button("\u9884\u89C8", "\u9884\u89C8", () => selectSource(false));
  const showCode = button("\u6E90\u7801", "\u67E5\u770B SVG \u6E90\u7801", () => selectSource(true));
  showImage.prepend(icon2("eye"));
  showCode.prepend(icon2("braces"));
  tabs.append(showImage, showCode);
  header.replaceChildren(brand, identity, tabs, close3);
  const source = ui2.svgDetailCode;
  source.tabIndex = 0;
  source.setAttribute("aria-label", "SVG \u6E90\u7801");
  const content = dialog.querySelector(".modal-content");
  const wait = node2("div", "drawing-wait");
  const glyph = node2("span", "drawing-glyph");
  glyph.append(icon2("pencil"));
  const waitTitle = node2("strong");
  const waitNote = node2("span");
  wait.append(glyph, waitTitle, waitNote);
  const canvas = node2("div", "drawing-canvas");
  canvas.append(stage, wait, source);
  const footer = node2("footer", "drawing-footer");
  const stats = node2("div", "drawing-stats");
  const state = node2("span", "drawing-state");
  const count3 = node2("span");
  const elapsed = node2("span");
  stats.append(state, count3, elapsed);
  const copy = button("\u590D\u5236\u6E90\u7801", "\u590D\u5236 SVG \u6E90\u7801", () => void copyText2(source.textContent));
  copy.prepend(icon2("copy"));
  footer.append(stats, toolbar, copy);
  content.replaceChildren(ui2.svgDetailStatus, canvas, footer);
  stage.tabIndex = 0;
  stage.setAttribute("aria-label", "\u7ED8\u56FE\u9884\u89C8\uFF0C\u53CC\u51FB\u653E\u5927\u6216\u8FD8\u539F\uFF0C\u653E\u5927\u540E\u53EF\u62D6\u52A8");
  let reading = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let opener, transition, zoomMotion;
  function moveDialog(closing) {
    if (reduced.matches || !dialog.animate) {
      if (closing) dialog.close();
      return;
    }
    dialog.classList.toggle("closing", closing);
    if (transition) {
      transition.reverse();
      return;
    }
    const frame = dialog.getBoundingClientRect();
    const origin = opener?.getBoundingClientRect();
    let transform = "scale(.94)";
    if (origin?.width && origin.height && origin.bottom > 0 && origin.top < innerHeight) {
      const x2 = origin.left + origin.width / 2 - frame.left - frame.width / 2;
      const y2 = origin.top + origin.height / 2 - frame.top - frame.height / 2;
      const scale = Math.min(origin.width / frame.width, origin.height / frame.height, 0.95);
      transform = `translate(${x2}px,${y2}px) scale(${scale})`;
    }
    const small = { transform, opacity: 0 };
    const full = { transform: "none", opacity: 1 };
    transition = dialog.animate(closing ? [full, small] : [small, full], {
      duration: closing ? 170 : 230,
      easing: closing ? "ease-in" : "cubic-bezier(.2,.75,.25,1)",
      fill: "both"
    });
    transition.onfinish = () => {
      transition.cancel();
      transition = null;
      if (dialog.classList.contains("closing")) dialog.close();
    };
  }
  function openDrawing2(trigger) {
    opener = trigger;
    opener?.focus({ preventScroll: true });
    openDialog2(dialog, showImage);
    moveDialog(false);
  }
  function dismiss(event) {
    event.preventDefault();
    if (!dialog.classList.contains("closing")) moveDialog(true);
  }
  close3.addEventListener("click", dismiss);
  dialog.addEventListener("cancel", dismiss);
  function selectSource(value) {
    reading = value;
    tabs.classList.toggle("reading-source", reading);
    showCode.setAttribute("aria-pressed", String(reading));
    showImage.setAttribute("aria-pressed", String(!reading));
    stage.hidden = reading;
    source.hidden = !reading;
    wait.hidden = reading || dialog.dataset.state !== "loading" || Boolean(stage.querySelector("img"));
    toolbar.hidden = reading || !stage.querySelector("img");
    copy.hidden = !reading;
  }
  selectSource(false);
  function updateDrawing2(result, config, milliseconds, at) {
    const info = targetInfo(config, platform2, result.model);
    const text2 = result.text || "";
    const loading = Boolean(result.loading);
    const problem = result.notice || result.error || "";
    const complete = extractSvgOutput(text2);
    const note = ui2.svgDetailStatus;
    ui2.svgDetailHeading.textContent = result.name;
    ui2.svgDetailHeading.title = info.title;
    const parts = [info.subtitle, (at ? result.paused : info.paused) && "\u5DF2\u505C\u7528", at && new Date(at).toLocaleString("zh-CN", { hour12: false })];
    ui2.svgDetailModel.textContent = parts.filter(Boolean).join(" \xB7 ");
    ui2.svgDetailModel.title = ui2.svgDetailModel.textContent;
    renderProviderMark(brand, info, platform2, node2, icon2);
    note.textContent = problem;
    note.hidden = !problem;
    if (source.textContent !== text2) {
      const follow = reading && source.scrollHeight - source.scrollTop - source.clientHeight <= 8;
      source.textContent = text2;
      if (follow) source.scrollTop = source.scrollHeight;
    }
    copy.disabled = !text2;
    count3.textContent = (loading ? "\u5DF2\u63A5\u6536 " : "") + text2.length.toLocaleString("zh-CN") + " \u5B57\u7B26";
    elapsed.hidden = !Number.isFinite(milliseconds);
    elapsed.textContent = elapsed.hidden ? "" : "\u8017\u65F6 " + formatFirstTokenDelay(milliseconds);
    const waiting = !text2 && !result.reasoningText;
    waitTitle.textContent = waiting ? "\u7B49\u5F85\u6A21\u578B\u54CD\u5E94" : text2 ? "\u6B63\u5728\u7ED8\u5236 SVG" : "\u6A21\u578B\u6B63\u5728\u601D\u8003";
    waitNote.textContent = text2 ? "\u63A5\u6536\u5B8C\u6210\u540E\u81EA\u52A8\u663E\u793A\uFF0C\u53EF\u5207\u6362\u5230\u6E90\u7801\u67E5\u770B\u8FDB\u5EA6" : "\u6536\u5230\u5B8C\u6574 SVG \u540E\u4F1A\u81EA\u52A8\u663E\u793A";
    function syncStage() {
      const rendered = Boolean(stage.querySelector("img"));
      dialog.dataset.state = loading ? "loading" : problem || !rendered ? "error" : "done";
      state.textContent = loading ? "\u7ED8\u5236\u4E2D" : problem ? "\u672A\u5B8C\u6210" : rendered ? "\u5DF2\u751F\u6210" : complete ? "\u65E0\u6CD5\u9884\u89C8" : "\u65E0\u5B8C\u6574 SVG";
      selectSource(reading);
    }
    renderSvgImage(stage, text2, {
      label: result.name + " \u7684\u7ED8\u56FE",
      loading,
      emptyStatus: problem ? "\u672A\u6536\u5230\u5B8C\u6574 SVG" : "\u6A21\u578B\u6CA1\u6709\u8FD4\u56DE SVG",
      onImageError: syncStage
    });
    syncStage();
  }
  function zoom(next) {
    next = Math.max(0, Math.min(next, levels2.length - 1));
    if (level === next) return;
    const image = stage.querySelector("img");
    const before = image && !reading && !transition && !reduced.matches && image.animate ? image.getBoundingClientRect() : null;
    zoomMotion?.cancel();
    const x2 = (stage.scrollLeft + stage.clientWidth / 2) / (stage.scrollWidth || 1);
    const y2 = (stage.scrollTop + stage.clientHeight / 2) / (stage.scrollHeight || 1);
    level = next;
    reset.textContent = levels2[level] + "%";
    smaller.disabled = level === 0;
    larger.disabled = level === levels2.length - 1;
    stage.classList.toggle("zoomed", level > 0);
    stage.style.setProperty("--drawing-size", reset.textContent);
    stage.scrollLeft = level ? x2 * stage.scrollWidth - stage.clientWidth / 2 : 0;
    stage.scrollTop = level ? y2 * stage.scrollHeight - stage.clientHeight / 2 : 0;
    if (before?.width) {
      const after = image.getBoundingClientRect();
      const transform = `translate(${before.left - after.left}px,${before.top - after.top}px) scale(${before.width / after.width})`;
      zoomMotion = image.animate([{ transform }, { transform: "none" }], {
        duration: 180,
        easing: "cubic-bezier(.2,.75,.25,1)"
      });
    }
  }
  zoom(0);
  dialog.addEventListener("keydown", (event) => {
    if (reading || event.altKey || event.metaKey || event.ctrlKey || !stage.querySelector("img")) return;
    if (!["+", "=", "-", "0"].includes(event.key)) return;
    event.preventDefault();
    zoom(event.key === "0" ? 0 : level + (event.key === "-" ? -1 : 1));
  });
  stage.addEventListener("dblclick", () => {
    if (stage.querySelector("img")) zoom(level ? 0 : 3);
  });
  stage.addEventListener("dragstart", (event) => event.preventDefault());
  stage.addEventListener("pointerdown", (event) => {
    if (!level || !event.isPrimary || event.button !== 0 || event.target.tagName !== "IMG") return;
    stage.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX + stage.scrollLeft, y: event.clientY + stage.scrollTop };
  });
  stage.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    stage.scrollLeft = drag.x - event.clientX;
    stage.scrollTop = drag.y - event.clientY;
  });
  stage.addEventListener("lostpointercapture", () => {
    drag = null;
  });
  dialog.addEventListener("close", () => {
    transition?.cancel();
    zoomMotion?.cancel();
    transition = zoomMotion = opener = null;
    dialog.classList.remove("closing");
    drag = null;
    content.scrollTop = source.scrollTop = 0;
    stage.replaceChildren();
    zoom(0);
    stage.svgRenderKey = null;
    source.textContent = "";
    delete dialog.dataset.state;
    selectSource(false);
  });
  function drawingPreview(text2, label, at, item) {
    const preview = node2("button", "tl-art");
    preview.type = "button";
    preview.setAttribute("aria-label", "\u653E\u5927\u67E5\u770B " + label + " \u7684 SVG");
    preview.setAttribute("aria-haspopup", "dialog");
    const image = node2("span", "tl-image");
    const cue = node2("span", "tl-enlarge", "\u653E\u5927\u67E5\u770B");
    cue.append(icon2("arrow-up-right"));
    preview.append(image, cue);
    function unavailable() {
      preview.disabled = true;
      preview.removeAttribute("aria-haspopup");
      preview.removeAttribute("aria-label");
      cue.remove();
    }
    renderSvgImage(image, text2, { label: label + " \u7684 SVG", onImageError: unavailable });
    if (!image.querySelector("img")) {
      unavailable();
      if (!text2.includes("</svg")) image.textContent = "\u672A\u6536\u5230\u5B8C\u6574 SVG\uFF0C\u65E0\u6CD5\u9884\u89C8\u3002";
      return preview;
    }
    preview.addEventListener("click", () => {
      const name = item.model.slice(item.model.indexOf("/") + 1);
      updateDrawing2({ ...item, text: text2, name, notice: item.note }, { id: item.account || "", model: item.model, name }, item.totalMs, at);
      openDrawing2(preview);
    });
    return preview;
  }
  return { drawingPreview, openDrawing: openDrawing2, updateDrawing: updateDrawing2 };
}

// magpie/settings.js
function mountSettings({ ui: ui2, node: node2, icon: icon2, platform: platform2, openDialog: openDialog2, copyText: copyText2 }) {
  const { modelDialog, batchDialog, modelForm, batchForm, advancedParameters, pricingParameters } = ui2;
  ui2.batchModelEnabled.closest(".batch-field").remove();
  ui2.modelBaseUrl.closest(".form-field").remove();
  ui2.modelApiKey.closest(".form-field").remove();
  ui2.modelId.readOnly = true;
  ui2.modelId.closest(".form-field").hidden = true;
  ui2.loadModels.remove();
  ui2.configurationTools.remove();
  ui2.importConfiguration.remove();
  function prepareForm(form) {
    const dialog = form.closest("dialog");
    dialog.classList.add("settings-dialog");
    const header = form.querySelector(".modal-heading");
    header.querySelector(".eyebrow").remove();
    const title = header.querySelector("h2");
    const heading = node2("div", "settings-title");
    title.replaceWith(heading);
    heading.append(title);
    const mark = node2("span", "provider-icon");
    header.prepend(mark);
    const save = form.querySelector('button[type="submit"]');
    save.type = "button";
    save.addEventListener("click", () => {
      if (form.reportValidity()) form.dispatchEvent(new Event("submit", { cancelable: true }));
    });
    form.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && event.target.tagName === "INPUT" && !event.isComposing) {
        event.preventDefault();
        save.click();
      }
    });
    form.addEventListener("invalid", (event) => {
      const section = event.target.closest("details");
      if (section) section.open = true;
    }, true);
    return { heading, title, mark, save };
  }
  const model = prepareForm(modelForm);
  model.title.textContent = "\u6A21\u578B\u8BBE\u7F6E";
  const route = node2("span", "settings-route");
  const paused = node2("span", "result-paused", "\u5DF2\u505C\u7528");
  route.id = "settingsRoute";
  modelDialog.setAttribute("aria-describedby", "settingsRoute settingsModelId");
  model.heading.append(route, paused);
  const identity = node2("div", "settings-id");
  const path2 = node2("span");
  path2.id = "settingsModelId";
  const copy = node2("button", "icon-button");
  copy.type = "button";
  copy.title = "\u590D\u5236\u6A21\u578B ID";
  copy.setAttribute("aria-label", copy.title);
  copy.append(icon2("copy"));
  copy.addEventListener("click", () => void copyText2(ui2.modelId.value));
  identity.append(path2, copy);
  model.heading.after(identity);
  modelForm.querySelector('label[for="modelName"]').textContent = "\u663E\u793A\u540D\u79F0";
  ui2.modelName.placeholder = "\u8F93\u5165\u663E\u793A\u540D\u79F0";
  modelForm.querySelector('label[for="modelTemperature"]').textContent = "\u6E29\u5EA6";
  model.save.textContent = "\u4FDD\u5B58";
  const options = node2("div", "settings-options");
  advancedParameters.before(options);
  options.append(advancedParameters, pricingParameters);
  const preview = node2("span", "settings-preview");
  advancedParameters.querySelector("summary").lastElementChild.before(preview);
  const unit = pricingParameters.querySelector(".pricing-unit");
  pricingParameters.querySelector(".pricing-note").textContent = "\u7559\u7A7A\u8868\u793A\u672A\u77E5\uFF0C\u586B 0 \u8868\u793A\u514D\u8D39\u3002\u4F30\u7B97\u4E0D\u542B\u6298\u6263\u3001\u7A0E\u8D39\u53CA Claude \u7F13\u5B58\u5199\u5165\u52A0\u4EF7\u3002";
  const prices = [ui2.inputPrice, ui2.cachedInputPrice, ui2.outputPrice];
  function updatePreview() {
    const effort = ui2.modelEffort.selectedOptions[0]?.textContent || "\u9ED8\u8BA4";
    preview.textContent = `\u601D\u8003 ${effort} \xB7 \u6E29\u5EA6 ${ui2.modelTemperature.value || "\u9ED8\u8BA4"}`;
    ui2.modelTemperature.placeholder = `\u9ED8\u8BA4 (0\u2013${ui2.modelTemperature.max})`;
    unit.textContent = pricingParameters.open || prices.some((input) => input.value !== "") ? "USD / \u767E\u4E07 Token" : "\u672A\u8BBE\u7F6E";
  }
  advancedParameters.addEventListener("input", updatePreview);
  pricingParameters.addEventListener("toggle", updatePreview);
  modelForm.querySelector(".modal-footer").prepend(node2("small", "", "\u4EC5\u5728\u7389\u8861\u5185\u751F\u6548"));
  const batch = prepareForm(batchForm);
  batch.title.textContent = "\u6279\u91CF\u8BBE\u7F6E";
  batch.mark.append(icon2("settings-2"));
  const count3 = node2("span", "settings-route");
  batch.heading.append(count3);
  batch.heading.after(ui2.batchDescription);
  ui2.batchDescription.textContent = "\u53EA\u4FEE\u6539\u52FE\u9009\u7684\u53C2\u6570";
  batchDialog.setAttribute("aria-describedby", "batchDescription");
  ui2.batchTemperatureEnabled.parentElement.replaceChildren(ui2.batchTemperatureEnabled, "\u6E29\u5EA6");
  for (const field of batchForm.querySelectorAll(".batch-field")) {
    field.querySelector("select,input[type=number]").setAttribute("aria-label", field.querySelector("label").textContent.trim());
  }
  batchForm.addEventListener("change", () => {
    batch.save.disabled = !batchForm.querySelector("input:checked");
    ui2.batchError.hidden = true;
  });
  return {
    edit(config) {
      if (!config) return;
      const info = targetInfo(config, platform2);
      renderProviderMark(model.mark, info, platform2, node2, icon2);
      route.textContent = route.title = info.routeLabel;
      paused.hidden = !info.paused;
      path2.textContent = path2.title = config.model;
      updatePreview();
      openDialog2(modelDialog, ui2.modelName);
      modelDialog.querySelector(".modal-content").scrollTop = 0;
    },
    batch(size) {
      count3.textContent = size + " \u4E2A\u6A21\u578B";
      batch.save.disabled = true;
      openDialog2(batchDialog, ui2.batchEffortEnabled);
      batchDialog.querySelector(".modal-content").scrollTop = 0;
    }
  };
}

// magpie/model-filters.js
function mountModelFilters({ node: node2, icon: icon2, sidebar, list, onChange }) {
  const button = node2("button", "icon-button");
  button.type = "button";
  button.id = "modelFilter";
  button.title = "\u7B5B\u9009\u6A21\u578B";
  button.setAttribute("aria-label", button.title);
  button.setAttribute("aria-haspopup", "dialog");
  button.append(icon2("funnel"));
  const panel2 = node2("div", "model-filters");
  panel2.id = "modelFilters";
  panel2.setAttribute("popover", "auto");
  panel2.setAttribute("role", "dialog");
  panel2.setAttribute("aria-label", "\u7B5B\u9009\u6A21\u578B");
  button.setAttribute("popovertarget", panel2.id);
  const header = node2("header");
  const reset = node2("button", "subtle-button", "\u91CD\u7F6E");
  const close3 = node2("button", "icon-button");
  close3.setAttribute("aria-label", "\u5173\u95ED\u7B5B\u9009");
  close3.append(icon2("x"));
  close3.addEventListener("click", () => panel2.hidePopover());
  header.append(node2("strong", "", "\u7B5B\u9009\u6A21\u578B"), reset, close3);
  const providers = /* @__PURE__ */ new Set(), models = /* @__PURE__ */ new Set();
  const group = (title) => {
    const box = node2("fieldset");
    box.append(node2("legend", "", title), node2("div", "filter-choices"));
    return box;
  };
  const sources = group("\u4F9B\u5E94\u5546"), names = group("\u6A21\u578B");
  const account = node2("select");
  account.id = "filterAccount";
  for (const [value, label] of [["", "\u4E0D\u9650\u8D26\u53F7"], ["auto", "\u81EA\u52A8\u5206\u914D"], ["pinned", "\u6307\u5B9A\u8D26\u53F7"], ["enabled", "\u5DF2\u542F\u7528\u8D26\u53F7"], ["disabled", "\u5DF2\u505C\u7528\u8D26\u53F7"]]) {
    account.add(new Option(label, value));
  }
  const control = node2("span", "select-control"), arrow = icon2("chevron-down");
  arrow.classList.add("select-chevron");
  control.append(account, arrow);
  const footer = node2("div", "filter-footer");
  const status = node2("span");
  status.setAttribute("role", "status");
  account.setAttribute("aria-label", "\u6309\u8D26\u53F7\u7B5B\u9009");
  footer.append(control, status);
  panel2.append(header, sources, names, footer);
  document.body.append(panel2);
  const rows = () => list.querySelectorAll(".model-choice");
  const includes = (values, key2) => !values.size || values.has(key2);
  function eligible(row, searching) {
    const d2 = row.dataset;
    if (account.value === "pinned") return row.classList.contains("account-choice");
    if (account.value) return d2.account === account.value;
    if (searching || row.classList.contains("is-selected")) return true;
    return !d2.duplicateRoute && (!d2.pinOnly || models.has(d2.model));
  }
  function matches(row, searching) {
    return eligible(row, searching) && includes(providers, row.dataset.provider) && includes(models, row.dataset.model);
  }
  function renderGroup(group2, values, choices) {
    const container = group2.lastElementChild;
    container.replaceChildren();
    for (const [value, row] of choices) {
      const source = group2 === sources;
      const label = source ? row.querySelector(".model-source").textContent : value;
      const chip = node2("button", "filter-choice");
      chip.type = "button";
      chip.title = source && value && value !== label ? label + " \xB7 " + value : label;
      chip.setAttribute("aria-pressed", String(values.has(value)));
      if (source) chip.append(row.querySelector(".provider-mark").cloneNode(true));
      chip.append(node2("span", "", label));
      chip.addEventListener("click", () => {
        if (values.has(value)) values.delete(value);
        else values.add(value);
        chip.setAttribute("aria-pressed", String(values.has(value)));
        if (source) renderModels2();
        onChange();
      });
      container.append(chip);
    }
    if (!choices.size) container.append(node2("small", "", "\u6682\u65E0\u5339\u914D\u9879"));
  }
  function renderModels2() {
    const choices = /* @__PURE__ */ new Map();
    for (const row of rows()) {
      const { provider, model } = row.dataset;
      if (models.has(model) || includes(providers, provider) && eligible(row, false)) choices.set(model, row);
    }
    renderGroup(names, models, choices);
  }
  function render3() {
    const choices = /* @__PURE__ */ new Map();
    for (const row of rows()) if (!choices.has(row.dataset.provider)) choices.set(row.dataset.provider, row);
    renderGroup(sources, providers, choices);
    renderModels2();
  }
  account.addEventListener("change", () => {
    renderModels2();
    onChange();
  });
  reset.addEventListener("click", () => {
    providers.clear();
    models.clear();
    account.value = "";
    render3();
    onChange();
    close3.focus({ preventScroll: true });
  });
  function position() {
    const top = button.getBoundingClientRect().bottom + 6;
    panel2.style.top = top + "px";
    panel2.style.left = Math.max(6, Math.min(sidebar.getBoundingClientRect().left + 5, innerWidth - 286)) + "px";
    panel2.style.maxHeight = Math.max(80, innerHeight - top - 8) + "px";
  }
  function keys(event) {
    if (event.key === "Escape" || event.key === "Enter" && (event.metaKey || event.ctrlKey)) event.stopPropagation();
  }
  panel2.addEventListener("beforetoggle", (event) => {
    if (event.newState === "open") {
      render3();
      position();
      window.addEventListener("resize", position);
      window.addEventListener("keydown", keys, true);
    } else {
      window.removeEventListener("resize", position);
      window.removeEventListener("keydown", keys, true);
    }
  });
  return {
    button,
    matches,
    get active() {
      return Boolean(providers.size || models.size || account.value);
    },
    sync() {
      const current = [...rows()];
      for (const id of providers) if (!current.some((r) => r.dataset.provider === id)) providers.delete(id);
      for (const id of models) if (!current.some((r) => r.dataset.model === id)) models.delete(id);
      if (panel2.matches(":popover-open")) render3();
    },
    update(total2, hidden) {
      reset.disabled = !this.active;
      button.classList.toggle("filtered", this.active);
      button.setAttribute("aria-pressed", String(this.active));
      button.title = this.active ? "\u5DF2\u7B5B\u9009 \xB7 \u70B9\u51FB\u8C03\u6574\u6216\u91CD\u7F6E" : "\u7B5B\u9009\u6A21\u578B";
      status.textContent = hidden ? `\u53E6\u6709 ${hidden} \u9879\u5DF2\u9009` : `\u663E\u793A ${total2} \u9879`;
    }
  };
}

// magpie/layout.js
function formatModelRow(row, config, effort, platform2, node2, icon2) {
  const info = platform2.directory.get(config.model);
  const account = platform2.accounts.get(config.id);
  const model = config.name || config.model.slice(config.model.indexOf("/") + 1);
  const source = info?.source || info?.provider || "Magpie";
  const route = accountLabel(config.id, config.model, platform2);
  const state = account ? account.enabled ? "\u5DF2\u542F\u7528" : "\u5DF2\u505C\u7528" : "";
  const thinking = config.reasoningEffort !== "default" && effort ? effort : "";
  const title = node2("span", "selected-title");
  title.append(node2("strong", "model-choice-name", model));
  if (thinking) title.append(node2("small", "effort", thinking));
  if (account?.enabled === false) title.append(node2("small", "paused", state));
  const details = node2("small", "selected-meta");
  details.append(providerMark(info, platform2, node2, icon2), node2("span", "model-source", source));
  if (route) details.append(node2("span", "route-separator", " \xB7 "), node2("span", "model-route", route));
  const label = row.querySelector(".model-choice-info");
  label.replaceChildren(title, details);
  const identity = [model, thinking && "\u601D\u8003" + thinking, state, source, route].filter(Boolean).join(" \xB7 ");
  label.title = config.model + "\n" + identity;
  row.dataset.provider = info?.provider || "";
  row.dataset.model = config.model.slice(config.model.indexOf("/") + 1);
  row.dataset.account = account ? account.enabled ? "enabled" : "disabled" : info?.routing ? "route" : "auto";
  row.dataset.search = [
    config.model,
    identity,
    account?.ref.slice(-6),
    account?.enabled === false ? "\u5DF2\u6682\u505C" : ""
  ].join(" ").toLowerCase();
  if (info?.pinOnly) row.dataset.pinOnly = "true";
  if (!account && !info?.routing && info?.accounts.some((a) => a.ref && a.enabled)) row.dataset.duplicateRoute = "true";
  row.classList.toggle("account-choice", Boolean(account));
  row.querySelector("input").setAttribute("aria-label", "\u9009\u62E9 " + identity);
  const edit = row.querySelector(".model-edit");
  edit.title = "\u7F16\u8F91 " + identity;
  edit.setAttribute("aria-label", edit.title);
}
function promptEditor({ editor, ui: ui2, icon: icon2, node: node2, openDialog: openDialog2 }) {
  const find = (selector) => document.querySelector(selector);
  const dialog = find("#promptDialog"), input = find("#promptInput");
  const reset = find("#resetPrompt"), save = find("#savePrompt"), error = find("#promptError");
  const edit = node2("button", "subtle-button");
  edit.id = "editPrompt";
  edit.append(icon2("pencil"), "\u7F16\u8F91\u63D0\u793A\u8BCD");
  const actions = node2("div", "task-actions");
  actions.append(edit, ui2.copyPrompt);
  const card = find(".question-card"), footer = node2("div", "task-footer");
  const details = node2("details", "task-info"), summary = node2("summary");
  const label = node2("span"), standard = node2("div"), custom = node2("pre", "custom-prompt");
  summary.append(icon2("chevron-right"), label);
  standard.append(find(".question-description"), ui2.candyQuestion, ui2.svgQuestion, find(".question-bottomline"), find(".prompt-disclosure"));
  details.append(summary, standard, custom);
  footer.append(details, actions);
  card.replaceChildren(footer);
  card.setAttribute("aria-label", "\u6D4B\u8BD5\u9898\u76EE");
  card.removeAttribute("aria-labelledby");
  function validate() {
    find("#promptLength").textContent = input.value.length.toLocaleString() + " / " + maxPromptLength.toLocaleString();
    reset.disabled = input.value === editor.current().original;
    error.hidden = true;
    try {
      cleanPrompt(input.value);
      save.disabled = false;
    } catch (cause) {
      error.textContent = cause.message;
      error.hidden = false;
      save.disabled = true;
    }
    input.setAttribute("aria-invalid", String(save.disabled));
  }
  edit.addEventListener("click", () => {
    const task = editor.current();
    const art = task.id === SVG_BENCHMARK.id;
    find("#promptHeading").textContent = (art ? "\u9E48\u9E55\u6D4B\u8BD5" : "\u7CD6\u679C\u6D4B\u8BD5") + " \xB7 \u7F16\u8F91\u63D0\u793A\u8BCD";
    find("#promptHelp").textContent = art ? "\u8BF7\u5728\u63D0\u793A\u8BCD\u4E2D\u8981\u6C42\u8FD4\u56DE\u5B8C\u6574 SVG\uFF0C\u4EE5\u4FBF\u9884\u89C8\u7ED8\u56FE\u3002" : "\u81EA\u5B9A\u4E49\u9898\u76EE\u9700\u624B\u52A8\u6838\u5BF9\u7B54\u6848\u3002\u6062\u590D\u9ED8\u8BA4\u9898\u76EE\u540E\u91CD\u65B0\u542F\u7528\u81EA\u52A8\u5224\u5206\u3002";
    input.value = task.prompt;
    validate();
    openDialog2(dialog, input);
    input.setSelectionRange(0, 0);
    input.scrollTop = 0;
  });
  input.addEventListener("input", validate);
  reset.addEventListener("click", () => {
    input.value = editor.current().original;
    validate();
    input.focus();
    input.setSelectionRange(0, 0);
    input.scrollTop = 0;
  });
  save.addEventListener("click", () => {
    validate();
    if (save.disabled) return;
    editor.apply(input.value);
    dialog.close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing) {
      event.preventDefault();
      event.stopPropagation();
      save.click();
    }
  });
  return (running) => {
    const task = editor.current();
    edit.disabled = running;
    standard.hidden = task.custom;
    custom.hidden = !task.custom;
    label.textContent = task.custom ? "\u81EA\u5B9A\u4E49\u63D0\u793A\u8BCD" : "\u67E5\u770B\u9898\u76EE";
    if (task.custom && custom.textContent !== task.prompt) custom.textContent = task.prompt;
  };
}
function mountPageScrollbar(workspace) {
  const root = document.createElement("div");
  root.className = "workspace-scroll";
  root.tabIndex = 0;
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "\u6D4B\u8BD5\u5185\u5BB9");
  workspace.before(root);
  root.append(workspace);
  const observer2 = new ResizeObserver(() => {
    if (!root.offsetWidth) return;
    const width = root.offsetWidth - root.clientWidth + "px";
    if (document.body.style.getPropertyValue("--page-bar") !== width) {
      document.body.style.setProperty("--page-bar", width);
    }
  });
  observer2.observe(root);
  const events = new AbortController();
  let idle;
  function hide() {
    clearTimeout(idle);
    root.classList.remove("page-scrolling");
  }
  root.addEventListener("scroll", () => {
    root.classList.add("page-scrolling");
    clearTimeout(idle);
    idle = setTimeout(hide, 550);
  }, { passive: true, signal: events.signal });
  window.addEventListener("pagehide", (event) => {
    hide();
    if (!event.persisted) {
      observer2.disconnect();
      events.abort();
    }
  }, { signal: events.signal });
}
function mountSelectionUndo({ sidebar, ui: ui2, node: node2, icon: icon2, selectedIds, toggleSelection: toggleSelection2, rowForModel: rowForModel2 }) {
  const notice = node2("div", "selection-undo");
  const message2 = node2("span");
  message2.setAttribute("role", "status");
  const undo = node2("button");
  undo.type = "button";
  undo.append(icon2("undo-2"), "\u64A4\u9500");
  notice.hidden = true;
  notice.append(message2, undo);
  sidebar.append(notice);
  let pending = [], timer;
  function dismiss() {
    clearTimeout(timer);
    pending = [];
    notice.hidden = true;
  }
  function resume() {
    clearTimeout(timer);
    if (!notice.hidden && !notice.matches(":hover, :focus-within")) {
      timer = setTimeout(dismiss, 6e3);
    }
  }
  function sync() {
    if (!pending.length) return;
    pending = pending.filter((id) => !selectedIds().has(id) && rowForModel2(id));
    if (!pending.length) return dismiss();
    const count3 = "\u5DF2\u53D6\u6D88 " + pending.length + " \u9879";
    if (message2.textContent !== count3) message2.textContent = count3;
    const label = rowForModel2(pending.at(-1))?.querySelector("input")?.getAttribute("aria-label");
    undo.title = label ? "\u6062\u590D" + label : "\u6062\u590D\u4E0A\u6B21\u53D6\u6D88\u7684\u9009\u62E9";
    notice.hidden = false;
  }
  function rememberDeselection2(id) {
    pending.push(id);
    sync();
    resume();
  }
  undo.addEventListener("click", () => {
    sync();
    const id = pending.at(-1);
    if (!id) return;
    const focused = document.activeElement === undo;
    toggleSelection2(id, true);
    queueMicrotask(() => {
      sync();
      if (focused && notice.hidden) {
        const row = rowForModel2(id);
        const input = row && !row.hidden && row.querySelector("input");
        (input || sidebar.querySelector(".model-search")).focus({ preventScroll: true });
      }
      resume();
    });
  });
  notice.addEventListener("pointerenter", () => clearTimeout(timer));
  notice.addEventListener("pointerleave", resume);
  notice.addEventListener("focusin", () => clearTimeout(timer));
  notice.addEventListener("focusout", () => queueMicrotask(resume));
  window.addEventListener("pagehide", dismiss);
  return { sync, rememberDeselection: rememberDeselection2 };
}
function mount2({ ui: ui2, icon: icon2, node: node2, svgNode: svgNode2, platform: platform2, rankings: rankings2, configs: configs2, showToast: showToast2, refresh, busy, selectedIds, editor, openDialog: openDialog2, copyText: copyText2, toggleSelection: toggleSelection2, rowForModel: rowForModel2 }) {
  const find = (selector) => document.querySelector(selector);
  const top = find(".plugin-bar");
  const sidebar = find(".sidebar");
  const workspace = find("#workspace");
  mountPageScrollbar(workspace);
  mountDivider(sidebar, platform2.local);
  const modeSwitch = find(".mode-switch");
  top.prepend(modeSwitch);
  const actions = find(".plugin-actions");
  actions.append(find(".launch-bar"), ui2.startTest);
  const reload = document.getElementById("refresh");
  const intelligence = intelligenceView({ ui: ui2, icon: icon2, node: node2, svgNode: svgNode2, platform: platform2, configs: configs2, selectedIds, showToast: showToast2, update });
  const fingerprint = fingerprintView({ ui: ui2, icon: icon2, node: node2, platform: platform2, configs: configs2, selectedIds, showToast: showToast2, update });
  const modes2 = [
    [ui2.modePelican, () => busy(ui2.modePelican)],
    [ui2.modeCandy, () => busy(ui2.modeCandy)],
    [ui2.modeIntelligence, intelligence.busy],
    [fingerprint.radio, fingerprint.busy]
  ];
  const indicator = node2("span", "mode-indicator");
  indicator.setAttribute("aria-hidden", "true");
  modeSwitch.append(indicator);
  reload.append(icon2("rotate-ccw"));
  let refreshing = false;
  reload.addEventListener("click", async () => {
    if (refreshing) return;
    refreshing = true;
    reload.setAttribute("aria-busy", "true");
    update();
    try {
      const removed = await refresh();
      platform2.refreshRankings();
      showToast2(removed ? "\u5DF2\u66F4\u65B0\uFF0C" + removed + " \u4E2A\u5DF2\u9009\u76EE\u6807\u4E0D\u518D\u53EF\u7528" : "\u6A21\u578B\u5217\u8868\u5DF2\u66F4\u65B0");
    } catch (error) {
      showToast2("\u5237\u65B0\u5931\u8D25 \xB7 " + error.message);
    } finally {
      refreshing = false;
      reload.removeAttribute("aria-busy");
      update();
    }
  });
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "\u641C\u7D22\u6765\u6E90\u3001\u6A21\u578B\u6216\u8D26\u53F7";
  search.setAttribute("aria-label", search.placeholder);
  search.className = "model-search";
  search.title = "\u53EF\u641C\u7D22\u6765\u6E90\u3001\u6A21\u578B\u3001\u8D26\u53F7\uFF0C\u6216\u8F93\u5165\u201C\u505C\u7528\u201D\u201C\u81EA\u52A8\u5206\u914D\u201D\u67E5\u770B\u9690\u85CF\u9879";
  find(".sidebar-heading").after(search);
  const scope2 = node2("div", "model-scope");
  scope2.setAttribute("role", "group");
  scope2.setAttribute("aria-label", "\u663E\u793A\u6A21\u578B");
  const all = node2("button");
  const allCount = node2("span", "all-count");
  all.append(node2("span", "", "\u5168\u90E8"), " ", allCount);
  const pickedOnly = node2("button");
  const pickedCount = node2("span", "picked-count");
  pickedOnly.append(node2("span", "", "\u5DF2\u9009"), " ", pickedCount);
  const scopeIndicator = node2("span", "scope-indicator");
  scopeIndicator.setAttribute("aria-hidden", "true");
  scope2.append(scopeIndicator, all, pickedOnly);
  const tools = node2("div", "model-tools");
  const filters = mountModelFilters({ node: node2, icon: icon2, sidebar, list: ui2.modelsList, onChange: resetScroll });
  tools.append(ui2.batchSettings, filters.button, reload);
  find(".sidebar-heading").append(tools, scope2);
  let selectedOnly = false;
  let allScrollTop = 0;
  for (const button of [all, pickedOnly]) {
    button.type = "button";
    button.setAttribute("aria-controls", "modelsList");
    button.addEventListener("click", () => {
      if (selectedOnly === (button === pickedOnly)) return;
      if (!selectedOnly) allScrollTop = ui2.modelsList.scrollTop;
      selectedOnly = button === pickedOnly;
      scope2.classList.toggle("show-picked", selectedOnly);
      filter();
      ui2.modelsList.scrollTop = selectedOnly ? 0 : allScrollTop;
    });
  }
  const missing = document.createElement("p");
  missing.className = "missing";
  missing.setAttribute("role", "status");
  ui2.modelsList.after(missing);
  const selectionUndo = mountSelectionUndo({ sidebar, ui: ui2, node: node2, icon: icon2, selectedIds, toggleSelection: toggleSelection2, rowForModel: rowForModel2 });
  function filter() {
    const term = search.value.trim().toLowerCase();
    const words = term.split(/\s+/);
    let total2 = 0, available = 0;
    all.setAttribute("aria-pressed", String(!selectedOnly));
    pickedOnly.setAttribute("aria-pressed", String(selectedOnly));
    const picked = ui2.modelsList.querySelectorAll(".model-choice.is-selected").length;
    pickedCount.textContent = String(picked);
    let visiblePicked = 0;
    for (const row of ui2.modelsList.querySelectorAll(".model-choice")) {
      const selected2 = row.classList.contains("is-selected");
      const matches = filters.matches(row, Boolean(term)) && words.every((word) => row.dataset.search.includes(word));
      if (matches) available++;
      if (matches && selected2) visiblePicked++;
      row.hidden = !matches || selectedOnly && !selected2;
      if (!row.hidden) total2++;
    }
    allCount.textContent = String(available);
    filters.update(total2, picked - visiblePicked);
    missing.hidden = Boolean(total2) || !term && !selectedOnly && !filters.active;
    if (!missing.hidden) missing.textContent = selectedOnly && !picked ? "\u6682\u65E0\u5DF2\u9009\u6A21\u578B\uFF0C\u8BF7\u5728\u300C\u5168\u90E8\u300D\u4E2D\u52FE\u9009\u3002" : "\u6CA1\u6709\u5339\u914D\u7684\u6A21\u578B";
  }
  function update() {
    reload.disabled = refreshing;
    let anyRunning = false;
    for (const [index, [input, isRunning]] of modes2.entries()) {
      const active = isRunning();
      anyRunning ||= active;
      const tab = input.closest(".mode-option");
      tab.classList.toggle("is-current", input.checked);
      tab.classList.toggle("is-running", active);
      if (active) input.setAttribute("aria-description", "\u6D4B\u8BD5\u8FDB\u884C\u4E2D");
      else input.removeAttribute("aria-description");
      if (input.checked && indicator.style.getPropertyValue("--mode-index") !== String(index)) {
        indicator.classList.toggle("no-motion", !document.hasFocus());
        indicator.style.setProperty("--mode-index", String(index));
      }
    }
    updatePrompt(busy());
    sidebar.dataset.running = String(anyRunning);
    for (const row of ui2.modelsList.querySelectorAll(".model-choice")) {
      const input = row.querySelector("input");
      const id = row.dataset.configId;
      const checked = selectedIds().has(id);
      input.checked = checked;
      row.classList.toggle("is-selected", checked);
    }
    fingerprint.render();
    intelligence.render();
    filter();
    selectionUndo.sync();
  }
  function resetScroll() {
    allScrollTop = 0;
    ui2.modelsList.scrollTop = 0;
    filter();
  }
  search.addEventListener("input", resetScroll);
  new MutationObserver(() => {
    filters.sync();
    update();
  }).observe(ui2.modelsList, { childList: true });
  new MutationObserver(update).observe(ui2.startTest, { attributes: true, attributeFilter: ["data-stopping"] });
  ui2.batchSettings.classList.replace("sidebar-secondary", "icon-button");
  ui2.batchSettings.replaceChildren(icon2("settings-2"));
  ui2.batchSettings.title = "\u6279\u91CF\u8BBE\u7F6E";
  ui2.batchSettings.setAttribute("aria-label", "\u6279\u91CF\u8BBE\u7F6E");
  const settings2 = mountSettings({ ui: ui2, node: node2, icon: icon2, platform: platform2, openDialog: openDialog2, copyText: copyText2 });
  ui2.modePelican.addEventListener("change", update);
  ui2.modeCandy.addEventListener("change", update);
  const updatePrompt = promptEditor({ editor, ui: ui2, icon: icon2, node: node2, openDialog: openDialog2 });
  for (const section of document.querySelectorAll(".task-info, .prompt-disclosure, .form-disclosure, .reasoning-disclosure")) {
    animateDisclosure(section);
  }
  ui2.runCaption.after(ui2.resultOverview);
  ui2.noResults.querySelector("h3").textContent = "\u9009\u62E9\u8981\u5BF9\u6BD4\u7684\u6A21\u578B";
  ui2.noResults.querySelector("p").textContent = "\u6700\u591A\u540C\u65F6\u6D4B\u8BD5 8 \u4E2A\u6A21\u578B\uFF0C\u5728\u8FD9\u91CC\u67E5\u770B\u7B54\u6848\u3001\u8017\u65F6\u548C\u7528\u91CF\u3002";
  ui2.emptyAddModel.remove();
  const drawingActions = node2("div", "drawing-actions");
  const sizeLabel = node2("label", "drawing-size", "\u5361\u7247\u5927\u5C0F");
  const sizeControl = node2("input");
  Object.assign(sizeControl, {
    type: "range",
    min: drawingSize.min,
    max: drawingSize.max,
    step: drawingSize.step,
    value: readDrawingSize(platform2.local.getItem(drawingSizeKey)) ?? drawingSize.initial
  });
  const resizeDrawings = () => {
    const size = sizeControl.valueAsNumber;
    ui2.svgResults.style.setProperty("--drawing-width", size + "px");
    ui2.svgResults.style.setProperty("--drawing-height", Math.round(size * 0.58) + "px");
  };
  sizeControl.addEventListener("input", resizeDrawings);
  sizeControl.addEventListener("change", () => platform2.local.setItem(drawingSizeKey, sizeControl.value));
  sizeLabel.append(sizeControl);
  ui2.svgCompareButton.before(drawingActions);
  drawingActions.append(sizeLabel, ui2.svgCompareButton);
  resizeDrawings();
  const { drawingPreview, openDrawing: openDrawing2, updateDrawing: updateDrawing2 } = mountDrawingView({ ui: ui2, node: node2, icon: icon2, openDialog: openDialog2, platform: platform2, copyText: copyText2 });
  workspace.append(rankings2.panel);
  mountTimeline(workspace, { platform: platform2, node: node2, icon: icon2, drawingPreview, rankings: rankings2, intelligence });
  update();
  document.body.classList.add("ready");
  document.getElementById("loading").remove();
  return { openDrawing: openDrawing2, updateDrawing: updateDrawing2, rememberDeselection: selectionUndo.rememberDeselection, settings: settings2, update };
}

// magpie/ranking-view.js
var qualityLabels = { candy: "\u6B63\u786E\u7387", intelligence: "\u6B63\u786E\u7387", audit: "\u63A5\u53E3\u8BC4\u5206", fingerprint: "\u6307\u7EB9\u8D28\u91CF" };
var qualityRules = {
  candy: "\u7B54\u5BF9\u5F97 70 \u5206\uFF0C\u7B54\u9519\u5F97 0 \u5206\u3002\u7A7A\u7B54\u6848\u548C\u8BF7\u6C42\u5931\u8D25\u603B\u5206\u4E3A 0\u3002\u81EA\u5B9A\u4E49\u9898\u548C\u65E0\u6CD5\u5224\u5B9A\u7684\u7B54\u6848\u4E0D\u8BA1\u5206\u3002",
  audit: "\u63A5\u53E3\u8BC4\u5206\u6298\u7B97\u4E3A 70 \u5206\u3002\u8017\u65F6\u548C\u7528\u91CF\u53D6\u9996\u6B21\u6210\u529F\u7684\u8FDE\u901A\u6027\u68C0\u67E5\uFF0C\u672A\u5B8C\u6210\u7684\u4F53\u68C0\u4E0D\u8BA1\u5206\u3002",
  fingerprint: "\u6709\u6548\u91C7\u6837\u5360 50 \u5206\uFF0C\u8BF7\u6C42\u6A21\u578B\u5728\u53C2\u8003\u5E93\u5185\u7684\u76F8\u5BF9\u6982\u7387\u5360 20 \u5206\u3002\u90E8\u5206\u6837\u672C\u6216\u5E93\u5916\u6A21\u578B\u7565\u53BB\u6982\u7387\u9879\uFF0C\u65E0\u6709\u6548\u7ED3\u679C\u8BA1 0 \u5206\u3002\u8017\u65F6\u53D6\u6574\u7EC4\u7528\u65F6\uFF0C\u7528\u91CF\u53D6\u4E09\u6B21\u5408\u8BA1\u3002\u6307\u7EB9\u4EC5\u4F9B\u53C2\u8003\u3002"
};
var count2 = (n) => Math.round(n).toLocaleString("zh-CN");
function scoreRule(kind, benchmark) {
  if (kind === "intelligence") return "\u6BCF\u9898\u7B49\u6743\uFF0C\u6B63\u786E\u7387\u6298\u7B97\u4E3A\u767E\u5206\u5236\u3002\u4EC5\u5B8C\u6574\u4F5C\u7B54\u7684\u76EE\u6807\u53C2\u4E0E\u6392\u540D\uFF0C\u8017\u65F6\u548C Token \u5355\u5217\u3002\u6309\u6A21\u578B\u3001\u4F9B\u5E94\u5546\u548C\u8D26\u53F7\u5206\u522B\u6392\u540D\uFF0C\u81EA\u52A8\u5206\u914D\u5355\u5217\u3002\u5386\u53F2\u603B\u699C\u5BF9\u5404\u6863\u8BD5\u5377\u7684\u5F97\u5206\u53D6\u5E73\u5747\u3002";
  const grouping = "\u6309\u6A21\u578B\u3001\u4F9B\u5E94\u5546\u548C\u8D26\u53F7\u5206\u522B\u6392\u540D\uFF0C\u81EA\u52A8\u5206\u914D\u5355\u5217\u3002\u5355\u9879\u91CD\u6D4B\u53EA\u66FF\u6362\u672C\u6B21\u5BF9\u5E94\u7ED3\u679C\uFF0C\u5386\u53F2\u603B\u699C\u4FDD\u7559\u6BCF\u6B21\u5F97\u5206\u3002";
  if (kind === "pelican") return "\u6BCF\u5F20\u56FE\u53EF\u8BC4 1 \u81F3 5 \u661F\uFF0C\u518D\u70B9\u4E00\u6B21\u5F53\u524D\u661F\u7EA7\u5373\u53EF\u6E05\u9664\u3002\u672A\u8BC4\u5206\u7684\u56FE\u7247\u4E0D\u53C2\u4E0E\u5747\u5206\u3002" + grouping;
  return qualityRules[kind] + "\u8017\u65F6\u5360 20 \u5206\uFF0CToken \u7528\u91CF\u5360 10 \u5206\u3002\u4E24\u9879\u5747\u6309\u6743\u91CD \xD7 \u57FA\u51C6 \xF7\uFF08\u57FA\u51C6 + \u5B9E\u6D4B\u503C\uFF09\u8BA1\u5206\uFF0C\u57FA\u51C6\u5206\u522B\u4E3A " + benchmark.ms / 1e3 + " \u79D2\u548C " + count2(benchmark.tokens) + " Tokens\u3002\u7F3A\u5931\u9879\u4E0D\u8BA1\u6743\u91CD\uFF0C\u6309\u5269\u4F59\u9879\u6298\u7B97\u4E3A\u767E\u5206\u5236\u3002" + grouping;
}
function createRankings({ platform: platform2, node: node2, icon: icon2, showToast: showToast2 }) {
  const panel2 = node2("section", "model-ranking");
  panel2.setAttribute("aria-label", "\u6A21\u578B\u6392\u540D");
  const header = node2("header", "rank-header");
  const info = node2("details", "rank-info");
  const summary = node2("summary");
  const rules = node2("p");
  const title = node2("h2", "", "\u6A21\u578B\u6392\u540D");
  summary.title = "\u8BC4\u5206\u8BF4\u660E";
  summary.setAttribute("aria-label", summary.title);
  summary.append(title, icon2("info"));
  info.append(summary, rules);
  animateDisclosure(info);
  const scope2 = node2("div", "rank-scope");
  scope2.setAttribute("role", "group");
  scope2.setAttribute("aria-label", "\u6392\u540D\u8303\u56F4");
  const current = node2("button", "", "\u672C\u6B21\u53C2\u4E0E");
  const history = node2("button", "", "\u5386\u53F2\u603B\u699C");
  scope2.append(node2("i", "rank-indicator"), current, history);
  header.append(info, scope2);
  const body = node2("div", "rank-body");
  const note = node2("p", "rank-note");
  note.setAttribute("role", "status");
  panel2.append(header, body, note);
  let kind, data, revision = 0, historical = false;
  const stars = /* @__PURE__ */ new Map();
  const saving = /* @__PURE__ */ new Map();
  const lookups = /* @__PURE__ */ new Map();
  function setScope(next) {
    if (historical !== next) body.scrollTop = 0;
    historical = next;
    scope2.classList.toggle("history", next);
    current.setAttribute("aria-pressed", String(!next));
    history.setAttribute("aria-pressed", String(next));
    if (data) render3();
  }
  current.addEventListener("click", () => setScope(false));
  history.addEventListener("click", () => setScope(true));
  setScope(false);
  function render3() {
    const art = kind === "pelican";
    const rows = historical ? data.history : data.current;
    const table = node2("table", "rank-table");
    table.setAttribute("aria-label", historical ? "\u5386\u53F2\u603B\u699C" : "\u672C\u6B21\u53C2\u4E0E");
    const columns = ["\u6392\u540D", "\u6A21\u578B", "\u4F9B\u5E94\u5546", "\u8D26\u53F7/\u5BC6\u94A5", art ? "\u5DF2\u8BC4" : "\u8BA1\u5206", art ? "\u5E73\u5747\u661F\u7EA7" : kind === "intelligence" ? "\u667A\u529B\u5F97\u5206" : "\u7EFC\u5408\u5206"];
    const labels2 = table.createTHead().insertRow();
    for (const column of columns) {
      const th = node2("th", "", column);
      th.scope = "col";
      labels2.append(th);
    }
    const tbody = table.createTBody();
    let rank;
    for (const [i2, row] of rows.entries()) {
      const tr = tbody.insertRow();
      const scored = row.score != null;
      if (i2 === 0 || rows[i2 - 1].score !== row.score) rank = i2 + 1;
      tr.classList.toggle("leading", rank === 1 && scored);
      tr.insertCell().append(node2("span", "rank-position", scored ? String(rank) : "\u2014"));
      const info2 = platform2.directory.get(row.model);
      const slash = row.model.indexOf("/");
      const model = node2("strong", "rank-name", row.model.slice(slash + 1));
      model.title = row.model;
      const source = info2?.source || (slash > 0 ? row.model.slice(0, slash) : "Magpie");
      const provider = node2("div", "rank-provider");
      provider.title = source;
      provider.append(providerMark(info2, platform2, node2, icon2), node2("span", "rank-source", source));
      const account = node2("span", "rank-account", accountLabel(row.account, row.model, platform2) || "\u2014");
      account.title = account.textContent;
      tr.insertCell().append(model);
      tr.insertCell().append(provider);
      tr.insertCell().append(account);
      const times = tr.insertCell();
      times.textContent = (historical ? row.count : row.count + "/" + row.total) + (art ? " \u5F20" : " \u6B21");
      const score = node2("div", "rank-value");
      if (scored) {
        if (art) score.append(icon2("star"));
        score.append(node2("strong", "", row.score.toFixed(1)));
      } else score.append(row.label);
      tr.insertCell().append(score);
      if (!art && scored) {
        const metrics = tbody.insertRow();
        metrics.className = "rank-facts";
        const facts = metrics.insertCell();
        facts.colSpan = columns.length;
        const values = [qualityLabels[kind] + " " + Number(row.quality.toFixed(1)) + (kind === "audit" ? " \u5206" : "%")];
        if (row.ms != null) values.push((kind === "intelligence" ? "\u6BCF\u9898\u8017\u65F6 " : "\u5E73\u5747\u8017\u65F6 ") + formatFirstTokenDelay(row.ms));
        if (row.tokens != null) values.push("\u5E73\u5747 " + count2(row.tokens) + " Tokens");
        facts.append(...values.map((value) => node2("span", "", value)));
      }
    }
    const empty = art ? "\u5728\u7ED8\u56FE\u5361\u7247\u6216\u65F6\u95F4\u7EBF\u4E2D\u70B9\u51FB\u661F\u661F\uFF0C\u5373\u53EF\u53C2\u4E0E\u6392\u540D\u3002" : "\u5B8C\u6210\u6D4B\u8BD5\u540E\uFF0C\u6709\u6548\u7ED3\u679C\u4F1A\u5728\u8FD9\u91CC\u6392\u540D\u3002";
    const content = rows.length ? table : node2("p", "rank-empty", empty);
    keepWorkspacePosition(panel2, () => {
      body.replaceChildren(content);
      note.textContent = data.skipped ? "\u6709 " + data.skipped + " \u6761\u8BB0\u5F55\u65E0\u6CD5\u8BFB\u53D6\uFF0C\u5DF2\u8DF3\u8FC7\u3002" : "";
    }, panel2);
  }
  async function load(next) {
    const request = ++revision;
    if (kind !== next) {
      kind = next;
      panel2.dataset.kind = kind;
      data = null;
      body.replaceChildren();
      info.open = false;
      rules.textContent = "\u6B63\u5728\u8BFB\u53D6\u8BC4\u5206\u8BF4\u660E\u2026";
      setScope(false);
      note.textContent = "\u6B63\u5728\u8BFB\u53D6\u6392\u540D\u2026";
    }
    try {
      const result = await platform2.json("/api/ranking?kind=" + kind);
      if (request !== revision) return;
      data = result;
      rules.textContent = scoreRule(kind, data.benchmark);
      for (const { id, index, stars: value } of data.drawings || []) {
        const key2 = id + ":" + index;
        if (!saving.has(key2)) sync(key2, value);
      }
      if (kind === "pelican") {
        for (const meta of document.querySelectorAll(".drawing-meta")) meta.resolveLegacy?.();
      }
      render3();
    } catch {
      if (request !== revision) return;
      const retry = node2("button", "link-button", "\u91CD\u8BD5");
      retry.addEventListener("click", () => void load(kind));
      note.replaceChildren("\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\u6392\u540D\u3002", retry);
    }
  }
  function paint(group, preview) {
    const value = stars.get(group.dataset.rating) || 0;
    for (const [i2, button] of [...group.children].entries()) {
      const n = i2 + 1;
      button.classList.toggle("lit", n <= (preview ?? value));
      button.setAttribute("aria-pressed", String(n === value));
      button.title = value === n ? n + " \u661F\uFF0C\u518D\u6B21\u70B9\u51FB\u6E05\u9664\u8BC4\u5206" : "\u8BC4\u4E3A " + n + " \u661F";
      button.tabIndex = n === (value || 1) ? 0 : -1;
    }
  }
  function sync(key2, value) {
    stars.set(key2, value);
    for (const group of document.querySelectorAll(".drawing-rating")) {
      if (group.dataset.rating === key2) paint(group);
    }
  }
  async function save(key2, value) {
    const pending = saving.get(key2);
    if (pending) {
      pending.latest = value;
      sync(key2, value);
      return;
    }
    const [id, index] = key2.split(":");
    let confirmed = stars.get(key2) || 0;
    const edit = { latest: value };
    saving.set(key2, edit);
    sync(key2, value);
    try {
      while (confirmed !== edit.latest) {
        const next = edit.latest;
        await platform2.json("/api/drawing-rating", { id, index: Number(index), stars: next });
        confirmed = next;
      }
    } catch {
      sync(key2, confirmed);
      showToast2("\u8BC4\u5206\u672A\u80FD\u4FDD\u5B58\uFF0C\u8BF7\u518D\u8BD5\u4E00\u6B21");
    } finally {
      saving.delete(key2);
      if (kind === "pelican") void load(kind);
    }
  }
  function rating(id, index, value, label, image) {
    const key2 = id + ":" + index;
    if (!stars.has(key2)) stars.set(key2, value || 0);
    const group = node2("div", "drawing-rating");
    group.dataset.rating = key2;
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label + " \u7ED8\u56FE\u8BC4\u5206");
    for (let n = 1; n <= 5; n++) {
      const button = node2("button");
      button.type = "button";
      button.setAttribute("aria-label", n + " \u661F");
      button.append(icon2("star"));
      button.addEventListener("pointerenter", () => paint(group, n));
      button.addEventListener("click", () => void save(key2, stars.get(key2) === n ? 0 : n));
      button.addEventListener("keydown", (event) => {
        const next = { ArrowRight: n + 1, ArrowUp: n + 1, ArrowLeft: n - 1, ArrowDown: n - 1, Home: 1, End: 5, Delete: 0 }[event.key];
        if (next == null) return;
        event.preventDefault();
        const target = Math.min(5, Math.max(event.key === "Delete" ? 0 : 1, next));
        group.children[Math.max(0, target - 1)].focus({ preventScroll: true });
        void save(key2, target);
      });
      group.append(button);
    }
    image?.addEventListener("error", () => group.remove(), { once: true });
    group.addEventListener("pointerleave", () => paint(group));
    paint(group);
    return group;
  }
  function drawingMeta(source) {
    const meta = node2("div", "drawing-meta");
    meta.append(source);
    return meta;
  }
  async function resolveDrawing(record2) {
    if (!lookups.has(record2.id)) {
      const request = platform2.json("/api/timeline?id=" + record2.id);
      lookups.set(record2.id, request.finally(() => lookups.delete(record2.id)));
    }
    const run = await lookups.get(record2.id);
    return run.targets[record2.index];
  }
  function bindCard(card, result, config) {
    const meta = card.modelId.parentElement;
    const image = card.preview.querySelector("img");
    if (meta.result === result && meta.image === image && meta.ready === !result.loading) return;
    meta.result = result;
    meta.image = image;
    meta.ready = !result.loading;
    meta.resolveLegacy = null;
    meta.querySelector(".drawing-rating")?.remove();
    if (!image || result.loading || result.pending || result.notice || result.error) return;
    const label = result.name + " " + card.modelId.textContent;
    if (/^\d{13}-[a-f0-9-]{36}(?:-pelican)?:\d+$/.test(result.measurementId)) {
      const [id, index] = result.measurementId.split(":");
      meta.append(rating(id, index, 0, label, image));
      return;
    }
    const account = result.id.startsWith("acct-") ? result.id : void 0;
    let resolving = false;
    meta.resolveLegacy = async () => {
      const record2 = data?.drawings?.find((entry) => entry.model === (config || result).model && entry.account === account);
      if (!record2 || resolving) return;
      resolving = true;
      try {
        const item = await resolveDrawing(record2);
        if (meta.image !== image || meta.result !== result || image.parentElement !== card.preview) return;
        if (extractSvgOutput(item.text || item.answer) !== extractSvgOutput(result.text)) return;
        result.measurementId = record2.id + ":" + record2.index;
        meta.resolveLegacy = null;
        meta.append(rating(record2.id, record2.index, item.stars, label, image));
      } catch {
        resolving = false;
        if (meta.isConnected && meta.image === image) showToast2("\u65E7\u7ED8\u56FE\u8BC4\u5206\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\uFF0C\u53EF\u5728\u65F6\u95F4\u7EBF\u91CD\u8BD5");
      }
    };
    void meta.resolveLegacy();
  }
  return { panel: panel2, load, rating, drawingMeta, bindCard };
}

// magpie/drawing-dots.js
var motion = matchMedia("(prefers-reduced-motion: reduce)");
var spacing2 = 10;
var DrawingDots = class extends HTMLElement {
  connectedCallback() {
    this.canvas ??= this.appendChild(document.createElement("canvas"));
    this.context = this.canvas.getContext("2d");
    if (!this.context) return;
    this.preview = this.closest(".svg-result-preview");
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(this);
    this.visibilityObserver = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.refresh();
    });
    this.visibilityObserver.observe(this);
    this.preview.addEventListener("pointermove", this.move, { passive: true });
    this.preview.addEventListener("pointerleave", this.leave);
    motion.addEventListener("change", this.refresh);
    this.resize();
  }
  disconnectedCallback() {
    if (!this.context) return;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.visible = false;
    this.pointer = null;
    this.resizeObserver.disconnect();
    this.visibilityObserver.disconnect();
    this.preview.removeEventListener("pointermove", this.move);
    this.preview.removeEventListener("pointerleave", this.leave);
    motion.removeEventListener("change", this.refresh);
  }
  move = (event) => {
    if (event.pointerType !== "mouse" || motion.matches) return;
    const bounds = this.getBoundingClientRect();
    this.pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };
  leave = () => {
    this.pointer = null;
  };
  resize = () => {
    const { width, height } = this.getBoundingClientRect();
    this.width = width;
    this.height = height;
    const scale = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(width * scale);
    this.canvas.height = Math.round(height * scale);
    this.context.setTransform(scale, 0, 0, scale, 0, 0);
    this.color = getComputedStyle(this).color;
    this.x = width / 2;
    this.y = height / 2;
    this.refresh();
  };
  refresh = () => {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.paint(performance.now());
  };
  paint = (time2) => {
    const { context, width, height } = this;
    if (!width || !height) return;
    const still = motion.matches;
    const targetX = width * (0.5 + (still ? 0 : 0.17 * Math.sin(time2 / 1600)));
    const targetY = height * (0.5 + (still ? 0 : 0.16 * Math.cos(time2 / 2e3)));
    const pointer = still ? null : this.pointer;
    const easing = still ? 1 : pointer ? 0.15 : 0.065;
    this.x += ((pointer?.x ?? targetX) - this.x) * easing;
    this.y += ((pointer?.y ?? targetY) - this.y) * easing;
    context.clearRect(0, 0, width, height);
    context.fillStyle = this.color;
    const reach = Math.min(width, height) * 0.48;
    for (let y2 = height % spacing2 / 2; y2 < height; y2 += spacing2) {
      for (let x2 = width % spacing2 / 2; x2 < width; x2 += spacing2) {
        const dx = x2 - this.x;
        const dy = y2 - this.y;
        const distance = Math.hypot(dx, dy);
        const strength = Math.max(0, 1 - distance / reach) ** 2;
        const push = 10 * strength / Math.max(distance, 1);
        context.globalAlpha = 0.24 + strength * 0.66;
        context.beginPath();
        context.arc(x2 + dx * push, y2 + dy * push, 0.8 + strength * 1.15, 0, Math.PI * 2);
        context.fill();
      }
    }
    if (this.visible && !still) this.frame = requestAnimationFrame(this.paint);
  };
};
customElements.define("drawing-dots", DrawingDots);

// public/workbench.js
var KEYS = {
  benchmark: "apicheck.benchmark.v1",
  configs: "apicheck.compareConfigs.v1",
  selection: "apicheck.selectedConfigs.v1",
  results: "apicheck.compareResults.v1",
  history: "apicheck.answerHistory.v1",
  theme: "apicheck.theme",
  measurements: "apicheck.measurements.v1",
  experiment: "apicheck.lastExperiment.v1"
};
var $2 = (id) => document.getElementById(id);
var ui = Object.fromEntries([
  "modelsList",
  "addModel",
  "batchSettings",
  "startTest",
  "launchSummary",
  "workspaceStatus",
  "benchmarkPrompt",
  "testRows",
  "noResults",
  "resultsCount",
  "runCaption",
  "resultOverview",
  "exportTest",
  "clearTest",
  "emptyAddModel",
  "resultsSection",
  "historyHeading",
  "questionHeading",
  "questionCategory",
  "candyQuestion",
  "svgQuestion",
  "questionDescription",
  "questionRules",
  "referenceAnswer",
  "resultsRule",
  "svgResults",
  "modelDialog",
  "modelForm",
  "modelDialogHeading",
  "modelName",
  "modelBaseUrl",
  "modelApiKey",
  "modelId",
  "modelEffort",
  "modelTemperature",
  "modelFormError",
  "modelCatalog",
  "modelOptions",
  "modelLookupStatus",
  "loadModels",
  "revealKey",
  "saveModel",
  "configurationTools",
  "duplicateModel",
  "deleteModel",
  "advancedParameters",
  "importConfiguration",
  "importText",
  "importImage",
  "importStatus",
  "applyImport",
  "batchDialog",
  "batchForm",
  "batchDescription",
  "batchError",
  "batchModelEnabled",
  "batchModel",
  "batchEffortEnabled",
  "batchEffort",
  "batchTemperatureEnabled",
  "batchTemperature",
  "resultDialog",
  "resultDialogHeading",
  "resultDetailModel",
  "resultDetailMeta",
  "resultAnswer",
  "resultReasoning",
  "resultReasoningText",
  "resultDetailError",
  "copyAnswer",
  "retryDetail",
  "svgDetailDialog",
  "svgDetailHeading",
  "svgDetailModel",
  "svgDetailStatus",
  "svgDetailPreview",
  "svgDetailCode",
  "svgCompareToolbar",
  "svgCompareCount",
  "svgCompareButton",
  "svgCompareDialog",
  "svgComparePanels",
  "connection",
  "connectionText",
  "notification",
  "historyTip",
  "copyPrompt",
  "pricingParameters",
  "inputPrice",
  "cachedInputPrice",
  "outputPrice",
  "modePelican",
  "modeCandy",
  "modeIntelligence",
  "compareView"
].map((id) => [id, $2(id)]));
var platform = await openWorkspace(KEYS);
var rankings = createRankings({ platform, node, icon, showToast });
var localStorage = platform.local;
var fetch2 = platform.request;
var BENCHMARKS2 = createTasks(localStorage);
var [CANDY_BENCHMARK, SVG_BENCHMARK2] = BENCHMARKS2;
var storage = {
  get(key2, fallback = null) {
    try {
      return localStorage.getItem(key2) ?? fallback;
    } catch {
      return fallback;
    }
  },
  read(key2, fallback = null) {
    try {
      return JSON.parse(this.get(key2)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key2, value) {
    try {
      localStorage.setItem(key2, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  remove(key2) {
    try {
      localStorage.removeItem(key2);
    } catch {
    }
  }
};
var BENCHMARK2 = BENCHMARKS2.find((item) => item.id === storage.read(KEYS.benchmark)) || CANDY_BENCHMARK;
var configs = normalizeSavedConfigs(storage.read(KEYS.configs, []));
function rememberedSelection() {
  const ids = storage.read(KEYS.selection);
  return limitSelectedIds(configs, Array.isArray(ids) ? ids : [], MAX_MODELS);
}
var selected = rememberedSelection();
var answerHistory = normalizeHistory(storage.read(KEYS.history), new Set(configs.map((config) => config.id)));
var results = [];
var resultsPrompt = BENCHMARK2.prompt;
var measurements = normalizeMeasurements(storage.read(KEYS.measurements));
var savedExperimentId = storage.read(KEYS.experiment);
var latestExperimentId = typeof savedExperimentId === "string" && /^[a-zA-Z0-9-]{1,100}$/.test(savedExperimentId) ? savedExperimentId : measurements.entries.at(-1)?.experimentId || null;
var editingId = null;
var detailId = null;
var svgDetailId = null;
var modelFetchController = null;
var importGeneration = 0;
var saveTimer = null;
var clockTimer = null;
var toastTimer = null;
var benchmarkViews = new Map(BENCHMARKS2.map((task) => [task, {
  runs: createRunCoordinator(),
  targets: /* @__PURE__ */ new Map(),
  freshHistory: /* @__PURE__ */ new Map(),
  results: [],
  latestExperimentId: null,
  configs: /* @__PURE__ */ new Set()
}]));
var comparison = benchmarkViews.get(BENCHMARK2);
function clearIdleTargets() {
  for (const view of benchmarkViews.values()) {
    if (!view.runs.hasActive()) view.targets.clear();
  }
}
var rowElements = /* @__PURE__ */ new Map();
var dialogOpeners = /* @__PURE__ */ new Map();
var historyCells = /* @__PURE__ */ new WeakMap();
var historyTipAnchor = null;
var historyTipTimer = null;
var historyPointer = "mouse";
function isTesting() {
  return comparison.runs.hasActive();
}
function formatMoney(value) {
  if (!Number.isFinite(value)) return "\u2014";
  if (value === 0) return "$0.00";
  if (Math.abs(value) < 1e-6) return value < 0 ? "> \u2212$0.000001" : "< $0.000001";
  const digits = Math.abs(value) < 0.01 ? 6 : 4;
  return `${value < 0 ? "\u2212" : ""}$${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: digits })}`;
}
function formatCount(value) {
  return Number.isFinite(value) ? value.toLocaleString("en-US") : "\u2014";
}
function formatPercent(value) {
  return Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : "\u2014";
}
function recordMeasurement(result, config, task) {
  if (task.custom) return;
  const entry = createMeasurement(result, config, { prompt: task.prompt });
  if (!entry) return;
  measurements = appendMeasurement(measurements, entry);
  if (!storage.set(KEYS.measurements, measurements)) showToast("\u7528\u91CF\u8BB0\u5F55\u672A\u80FD\u4FDD\u5B58\uFF0C\u8BF7\u68C0\u67E5\u6D4F\u89C8\u5668\u5B58\u50A8\u7A7A\u95F4");
}
function node(tag, className = "", text2 = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text2) element.textContent = text2;
  return element;
}
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("icon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#${name}`);
  svg.append(use);
  return svg;
}
function buttonIcon(name, label, onClick, className = "icon-button") {
  const button = node("button", className);
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.append(icon(name));
  button.addEventListener("click", onClick);
  return button;
}
function showToast(message2, action = null) {
  clearTimeout(toastTimer);
  ui.notification.replaceChildren(node("span", "", message2));
  if (action) {
    const button = node("button", "", action.label);
    button.type = "button";
    button.addEventListener("click", () => {
      ui.notification.hidePopover();
      action.run();
    }, { once: true });
    ui.notification.append(button);
  }
  if (!ui.notification.matches(":popover-open")) ui.notification.showPopover();
  toastTimer = setTimeout(() => {
    if (ui.notification.matches(":popover-open")) ui.notification.hidePopover();
  }, action ? 7e3 : 3800);
}
function formError(element, message2 = "") {
  element.textContent = message2;
  element.hidden = !message2;
}
function openDialog(dialog, focus = null) {
  hideHistoryTip();
  if (!dialog.open) {
    dialogOpeners.set(dialog, document.activeElement);
    dialog.showModal();
  }
  if (focus) focus.focus();
}
function saveConfigs(next) {
  if (!storage.set(KEYS.configs, next)) throw new Error("\u6D4F\u89C8\u5668\u65E0\u6CD5\u4FDD\u5B58\u914D\u7F6E\uFF0C\u8BF7\u68C0\u67E5\u5B58\u50A8\u6743\u9650\u6216\u5269\u4F59\u7A7A\u95F4");
  configs = next;
  clearIdleTargets();
}
function saveSelection() {
  storage.set(KEYS.selection, [...selected]);
}
function saveResults() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const snapshot = createResultSnapshot({ prompt: resultsPrompt, results });
  if (snapshot) storage.set(KEYS.results, snapshot);
  else storage.remove(KEYS.results);
}
function queueResultSave() {
  if (saveTimer !== null) return;
  saveTimer = setTimeout(saveResults, 500);
}
function updateControls() {
  const running = isTesting();
  const chosen = configs.filter((config) => selected.has(config.id));
  ui.addModel.disabled = running;
  ui.batchSettings.disabled = !chosen.length;
  for (const { lookup } of rowElements.values()) lookup.disabled = running;
  ui.startTest.disabled = !running && !chosen.length;
  ui.startTest.dataset.stopping = String(running);
  ui.startTest.setAttribute("aria-label", running ? "\u505C\u6B62\u6D4B\u8BD5" : "\u5F00\u59CB\u6D4B\u8BD5");
  ui.startTest.title = running ? "\u505C\u6B62\u6D4B\u8BD5\uFF08Esc\uFF09" : "\u5F00\u59CB\u6D4B\u8BD5\uFF08\u2318 / Ctrl + Enter\uFF09";
  ui.startTest.replaceChildren(icon(running ? "square" : "play"), node("span", "", running ? "\u505C\u6B62\u6D4B\u8BD5" : "\u5F00\u59CB\u6D4B\u8BD5"));
  document.querySelector(".launch-bar").dataset.running = String(running);
  ui.launchSummary.textContent = running ? "\u6D4B\u8BD5\u8FDB\u884C\u4E2D" : chosen.length ? chosen.length + " \u4E2A\u6A21\u578B" : "\u7B49\u5F85\u9009\u62E9\u6A21\u578B";
  ui.workspaceStatus.textContent = running ? "\u6D4B\u8BD5\u8FDB\u884C\u4E2D" : chosen.length ? "\u51C6\u5907\u5C31\u7EEA" : configs.length ? "\u7B49\u5F85\u9009\u62E9" : "\u7B49\u5F85\u914D\u7F6E";
  ui.workspaceStatus.closest(".workspace-tag").dataset.state = running ? "running" : chosen.length ? "ready" : "idle";
  ui.clearTest.disabled = running || !results.length;
  ui.exportTest.disabled = !visibleResults().some((result) => !result.pending) && (BENCHMARK2.custom || !measurementsFor(measurements, chosen).length);
  ui.emptyAddModel.hidden = configs.length > 0;
  ui.resultsSection.setAttribute("aria-busy", String(running));
  ui.benchmarkPrompt.textContent = BENCHMARK2.prompt;
  if (running && clockTimer === null) clockTimer = setInterval(updateElapsed, 1e3);
  if (!running && clockTimer !== null) {
    clearInterval(clockTimer);
    clockTimer = null;
  }
}
function toggleSelection(id, checked) {
  if (checked && selected.size >= MAX_MODELS) {
    showToast(`\u6700\u591A\u540C\u65F6\u9009\u62E9 ${MAX_MODELS} \u4E2A\u6A21\u578B`);
    const checkbox = rowForModel(id)?.querySelector("input");
    if (checkbox) checkbox.checked = false;
    return;
  }
  if (checked) selected.add(id);
  else if (selected.delete(id)) rememberDeselection(id);
  clearIdleTargets();
  rowForModel(id)?.classList.toggle("is-selected", checked);
  saveSelection();
  renderResults();
}
function rowForModel(id) {
  return [...ui.modelsList.querySelectorAll("[data-config-id]")].find((row) => row.dataset.configId === id);
}
function renderModels() {
  const scrollTop = ui.modelsList.scrollTop;
  const focusedId = document.activeElement?.closest("[data-config-id]")?.dataset.configId;
  ui.modelsList.replaceChildren();
  if (!configs.length) {
    const empty = node("div", "sidebar-empty");
    empty.append(icon("layers"), node("strong", "", "\u672A\u8BFB\u53D6\u5230\u7F51\u5173\u6A21\u578B"), node("p", "", "\u8BF7\u68C0\u67E5\u4F9B\u5E94\u5546\u5E76\u5237\u65B0"));
    ui.modelsList.append(empty);
  }
  configs.forEach((config, index) => {
    const row = node("article", `model-choice${selected.has(config.id) ? " is-selected" : ""}`);
    row.dataset.configId = config.id;
    const label = node("label", "model-checkbox");
    const checkbox = node("input");
    checkbox.type = "checkbox";
    checkbox.id = `choose-model-${index}`;
    checkbox.checked = selected.has(config.id);
    checkbox.setAttribute("aria-label", `\u9009\u62E9 ${config.name}`);
    checkbox.addEventListener("change", () => toggleSelection(config.id, checkbox.checked));
    label.append(checkbox);
    const information = node("label", "model-choice-info");
    information.htmlFor = checkbox.id;
    const effort = { default: "\u9ED8\u8BA4", none: "\u5173\u95ED", low: "\u4F4E", medium: "\u4E2D", high: "\u9AD8", xhigh: "\u6781\u9AD8" }[config.reasoningEffort];
    const edit = buttonIcon("ellipsis", `\u7F16\u8F91 ${config.name}`, () => editModel(config), "icon-button model-edit");
    row.append(label, information, edit);
    formatModelRow(row, config, effort, platform, node, icon);
    ui.modelsList.append(row);
  });
  ui.modelsList.scrollTop = scrollTop;
  if (focusedId) rowForModel(focusedId)?.querySelector("input")?.focus({ preventScroll: true });
  updateControls();
}
function verdictBadge(result) {
  const verdict = taskVerdict(result, BENCHMARK2);
  if (BENCHMARK2 === SVG_BENCHMARK2 && verdict.state === "unscored" && extractSvgOutput(result.text)) {
    return document.createDocumentFragment();
  }
  const problem = [result.error, result.notice].filter(Boolean).join("\n\n");
  const badge = problem && !result.loading ? errorTrigger(node, "verdict", verdict.label, problem) : node("span", "verdict");
  if (badge.matches("button")) badge.replaceChildren();
  badge.dataset.state = verdict.state;
  const symbols2 = { correct: "circle-check", incorrect: "circle-x", error: "triangle-alert", empty: "circle-x", running: "loader-circle", pending: "clock-3", unscored: "circle-help", previous: "file-text" };
  const symbol = icon(symbols2[verdict.state]);
  if (verdict.state === "running") {
    const spinner = node("span", "verdict-spinner");
    spinner.append(symbol);
    badge.append(spinner);
  } else badge.append(symbol);
  badge.append(node("span", "", verdict.label));
  return badge;
}
function recordHistory(result, config, task) {
  const entry = taskHistoryEntry(result, config, task);
  if (!entry) return;
  answerHistory = appendHistoryEntry(answerHistory, config.id, entry);
  benchmarkViews.get(task).freshHistory.set(config.id, entry.at);
  storage.set(KEYS.history, answerHistory);
}
function historyFor(id) {
  const config = comparison.targets.get(id) || configs.find((item) => item.id === id);
  const result = results.find((item) => item.id === id);
  return { config, entries: config ? entriesFor(answerHistory, config, { benchmark: BENCHMARK2.historyId, cacheProbe: result?.cacheProbe === true, conversation: result?.conversation === true }) : [] };
}
function attemptLabel(state) {
  return BENCHMARK2 === SVG_BENCHMARK2 && state === "unscored" ? "\u5DF2\u8FD4\u56DE" : HISTORY_LABELS[state];
}
function attemptSummary(entries) {
  if (BENCHMARK2 !== SVG_BENCHMARK2) return describeHistory(entries);
  const errors = entries.filter((entry) => ["error", "empty"].includes(entry.state)).length;
  return "\u6700\u8FD1 " + entries.length + " \u6B21\u7ED8\u56FE" + (errors ? " \xB7 \u672A\u5B8C\u6210 " + errors : "");
}
function historyCell(entry, fresh = false) {
  const cell = node("span", `history-cell${fresh ? " is-fresh" : ""}`);
  cell.dataset.state = entry.state;
  historyCells.set(cell, entry);
  return cell;
}
function renderHistory(elements, result) {
  const { config, entries } = historyFor(result.id);
  const running = Boolean(result.loading);
  const key2 = `${running}|${entries.length}|${entries.at(-1)?.at ?? 0}|${config?.model ?? ""}|${config?.reasoningEffort ?? ""}|${config?.baseUrl ?? ""}`;
  if (elements.historyKey === key2) return;
  elements.historyKey = key2;
  const strip = elements.history;
  if (historyTipAnchor && strip.contains(historyTipAnchor)) hideHistoryTip();
  const freshAt = comparison.freshHistory.get(result.id);
  comparison.freshHistory.delete(result.id);
  const cells = entries.slice(-(HISTORY_WINDOW - Number(running))).reverse().map((entry) => historyCell(entry, entry.at === freshAt));
  if (running) cells.unshift(historyCell({ state: "running" }));
  strip.replaceChildren(...cells);
  strip.hidden = !cells.length;
  strip.tabIndex = entries.length ? 0 : -1;
  strip.setAttribute("aria-label", entries.length ? `${BENCHMARK2 === SVG_BENCHMARK2 ? "\u7ED8\u56FE\u5386\u53F2" : "\u7B54\u9898\u5386\u53F2"}\uFF0C${attemptSummary(entries)}\uFF0C\u6700\u65B0\u4E00\u6B21${attemptLabel(entries.at(-1).state)}` : "\u672C\u6B21\u6D4B\u8BD5\u8FDB\u884C\u4E2D");
  renderAverageDuration(elements.average, entries);
}
function renderAverageDuration(cell, entries) {
  const { points, average, max } = timingSeries(entries);
  if (!points.length) {
    cell.replaceChildren(node("span", "average-empty", "\u2014"));
    cell.title = "\u6682\u65E0\u6709\u6548\u4F5C\u7B54\u7684\u8017\u65F6\u8BB0\u5F55";
    return;
  }
  const width = 64;
  const height = 22;
  const ceiling = Math.max(1, max * 1.1);
  const x2 = (index) => points.length === 1 ? width / 2 : 2 + index * (width - 4) / (points.length - 1);
  const y2 = (ms) => height - 2 - ms / ceiling * (height - 4);
  const svg = svgNode("svg", { class: "average-sparkline", viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" });
  svg.append(svgNode("line", { class: "duration-average", x1: 0, x2: width, y1: y2(average), y2: y2(average) }));
  if (points.length > 1) svg.append(svgNode("polyline", { class: "duration-line", points: points.map((point, index) => `${x2(index).toFixed(1)},${y2(point.totalMs).toFixed(1)}`).join(" ") }));
  const last = points.at(-1);
  const dot = svgNode("circle", { class: "duration-dot", cx: x2(points.length - 1), cy: y2(last.totalMs), r: 2.4 });
  dot.dataset.state = last.state;
  svg.append(dot);
  cell.replaceChildren(node("span", "average-value", formatFirstTokenDelay(average)), svg);
  cell.title = `\u6700\u8FD1 ${points.length} \u6B21\u6709\u6548\u4F5C\u7B54\u5E73\u5747 ${Math.round(average)} ms`;
}
function historyTipLines(entry, entries) {
  const head = node("div", "history-tip-head");
  const swatch = node("span", "history-swatch");
  swatch.dataset.state = entry.state;
  head.append(swatch, node("strong", "", entry.state === "running" ? "\u6D4B\u8BD5\u4E2D" : attemptLabel(entry.state)));
  if (entry.answer && BENCHMARK2 !== SVG_BENCHMARK2) head.append(node("span", entry.state === "unscored" ? "history-tip-text" : "history-tip-answer", entry.state === "unscored" ? `\u201C${entry.answer}\u201D` : `\u7B54\u6848 ${entry.answer}`));
  const meta = entry.state === "running" ? "\u5B8C\u6210\u540E\u4F1A\u5728\u8FD9\u91CC\u8BB0\u4E00\u683C" : [formatHistoryTime(entry.at), entry.totalMs === null ? "" : `\u8017\u65F6 ${formatDuration(entry.totalMs)}`].filter(Boolean).join(" \xB7 ");
  const lines = [head, node("div", "history-tip-meta", meta)];
  if (entry.note) lines.push(node("div", "history-tip-note", modelIssue(entry.note)?.hint || entry.note));
  const chart = durationChart(entries, entry);
  if (chart) lines.push(chart);
  if (entries.length) lines.push(node("div", "history-tip-summary", attemptSummary(entries)));
  return lines;
}
function svgNode(tag, attributes = {}) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}
function durationChart(entries, activeEntry = null) {
  const { points, average, max } = timingSeries(entries);
  if (!points.length) return null;
  const width = 260;
  const height = 76;
  const pad2 = { top: 8, right: 7, bottom: 8, left: 7 };
  const plotWidth = width - pad2.left - pad2.right;
  const plotHeight = height - pad2.top - pad2.bottom;
  const ceiling = Math.max(1, max * 1.12);
  const x2 = (index) => pad2.left + (points.length === 1 ? plotWidth / 2 : index * plotWidth / (points.length - 1));
  const y2 = (ms) => pad2.top + plotHeight - ms / ceiling * plotHeight;
  const coordinates = points.map((point, index) => [x2(index), y2(point.totalMs)]);
  const svg = svgNode("svg", { class: "duration-chart", viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": `\u6700\u8FD1 ${points.length} \u6B21\u7528\u65F6\uFF0C\u5E73\u5747 ${formatDuration(average)}` });
  svg.append(
    svgNode("line", { class: "duration-grid", x1: pad2.left, x2: width - pad2.right, y1: height - pad2.bottom, y2: height - pad2.bottom }),
    svgNode("line", { class: "duration-average", x1: pad2.left, x2: width - pad2.right, y1: y2(average), y2: y2(average) })
  );
  if (coordinates.length > 1) svg.append(svgNode("polyline", { class: "duration-line", points: coordinates.map(([cx, cy]) => `${cx.toFixed(1)},${cy.toFixed(1)}`).join(" ") }));
  points.forEach((point, index) => {
    const [cx, cy] = coordinates[index];
    const dot = svgNode("circle", { class: `duration-dot${point === activeEntry ? " is-active" : ""}`, cx, cy, r: point === activeEntry ? 4 : 2.5 });
    dot.dataset.state = point.state;
    svg.append(dot);
  });
  const wrapper = node("div", "duration-chart-wrap");
  const head = node("div", "duration-chart-head");
  head.append(node("span", "", `\u6700\u8FD1 ${points.length} \u6B21\u7528\u65F6`), node("span", "duration-average-label", `\u5E73\u5747 ${formatDuration(average)}`));
  wrapper.append(head, svg);
  return wrapper;
}
function historySummaryLines(entries) {
  const latest = entries.at(-1);
  const lines = [
    node("div", "history-tip-head", BENCHMARK2 === SVG_BENCHMARK2 ? "\u7ED8\u56FE\u5386\u53F2" : "\u7B54\u9898\u5386\u53F2"),
    node("div", "history-tip-meta", attemptSummary(entries))
  ];
  const chart = durationChart(entries, latest);
  if (chart) lines.push(chart);
  lines.push(node("div", "history-tip-summary", `\u6700\u65B0\uFF1A${attemptLabel(latest.state)} \xB7 ${formatHistoryTime(latest.at)}`));
  return lines;
}
function showHistoryTip(anchor2, lines) {
  clearTimeout(historyTipTimer);
  const tip = ui.historyTip;
  tip.replaceChildren(...lines);
  if (!tip.matches(":popover-open")) tip.showPopover();
  historyTipAnchor = anchor2;
  const target = anchor2.getBoundingClientRect();
  const box = tip.getBoundingClientRect();
  const margin = 8;
  const center = target.left + target.width / 2;
  const left = Math.min(Math.max(margin, center - box.width / 2), innerWidth - box.width - margin);
  const above = target.top - box.height - 10;
  const placement = above >= margin ? "top" : "bottom";
  tip.dataset.placement = placement;
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(placement === "top" ? above : target.bottom + 10)}px`;
  tip.style.setProperty("--tip-x", `${Math.round(center - left)}px`);
}
function showEntryTip(cell) {
  const entry = historyCells.get(cell);
  const id = cell.closest(".test-row")?.dataset.resultId;
  if (!entry || !id) return;
  showHistoryTip(cell, historyTipLines(entry, historyFor(id).entries));
}
function hideHistoryTip(delay = 0) {
  clearTimeout(historyTipTimer);
  const hide = () => {
    historyTipAnchor = null;
    if (ui.historyTip.matches(":popover-open")) ui.historyTip.hidePopover();
  };
  if (delay) historyTipTimer = setTimeout(hide, delay);
  else hide();
}
var svgCards = /* @__PURE__ */ new Map();
var svgCompareIds = /* @__PURE__ */ new Set();
var SVG_COMPARE_LIMIT = 2;
function createSvgCard(result) {
  const card = node("article", "svg-result-card");
  const heading = node("header", "svg-result-heading");
  const information = node("div", "svg-result-model");
  const name = node("strong", "", result.name);
  name.title = result.name;
  const modelId = node("span", "mono", result.model);
  const nameRow = node("div", "svg-result-name-row");
  nameRow.append(name, buttonIcon("rotate-ccw", `\u91CD\u65B0\u7ED8\u5236 ${result.name}`, (event) => {
    void runTest(result.id, event.currentTarget);
  }, "svg-result-retry icon-button"));
  information.append(nameRow, rankings.drawingMeta(modelId));
  const providerIcon = node("span", "provider-icon");
  const selectForCompare = node("input");
  selectForCompare.type = "checkbox";
  selectForCompare.addEventListener("change", () => toggleSvgCompare(result.id, selectForCompare.checked));
  const selection = node("label", "svg-compare-choice");
  selection.append(selectForCompare);
  heading.append(selection, information, providerIcon);
  const preview = node("div", "svg-result-preview");
  const openDetail = node("button", "svg-result-open");
  openDetail.type = "button";
  openDetail.setAttribute("aria-label", `\u67E5\u770B ${result.name} \u7ED8\u56FE\u8BE6\u60C5`);
  openDetail.setAttribute("aria-haspopup", "dialog");
  openDetail.addEventListener("click", () => openSvgDetail(result.id));
  openDetail.append(preview);
  const note = node("div", "svg-result-note");
  const status = node("p");
  const copy = node("button", "link-button", "\u590D\u5236\u7ED8\u56FE\u9898\u76EE");
  copy.type = "button";
  copy.addEventListener("click", () => {
    void copyText(SVG_BENCHMARK2.prompt);
  });
  note.append(status, copy);
  card.append(heading, openDetail, note);
  ui.svgResults.append(card);
  svgCards.set(result.id, { element: card, name, modelId, providerIcon, preview, note, status, copy, openDetail, selectForCompare, retry: nameRow.lastElementChild });
}
function svgEmptyStatus(result, issue = modelIssue(result.error)) {
  if (result.pending) return "\u5C1A\u672A\u8FD0\u884C";
  return issue?.label || (result.error || result.notice ? "\u7ED8\u56FE\u672A\u5B8C\u6210" : "\u672A\u8FD4\u56DE SVG");
}
function updateSvgCard(result, info) {
  const card = svgCards.get(result.id);
  if (!card) return;
  card.name.textContent = result.name;
  const label = result.name + " \xB7 " + info.routeLabel;
  card.name.title = label;
  renderTargetSource(card.modelId, info);
  card.openDetail.setAttribute("aria-label", "\u67E5\u770B " + label + " \u7ED8\u56FE\u8BE6\u60C5");
  card.selectForCompare.setAttribute("aria-label", "\u9009\u62E9 " + label + " \u7684\u7ED8\u56FE\u8FDB\u884C\u5BF9\u6BD4");
  card.retry.title = "\u91CD\u65B0\u7ED8\u5236 " + label;
  card.retry.setAttribute("aria-label", card.retry.title);
  renderProviderMark(card.providerIcon, info, platform, node, icon);
  card.canCompare = !result.loading && !result.pending;
  const issue = modelIssue(result.error);
  renderSvgImage(card.preview, result.text, {
    label: `${result.name} \u7ED8\u5236\u7684\u9E48\u9E55\u9A91\u81EA\u884C\u8F66`,
    loading: result.loading,
    emptyStatus: svgEmptyStatus(result, issue),
    onImageError: syncSvgCompareSelection
  });
  const progress = result.loading && card.preview.querySelector(".svg-preview-status");
  if (progress) updateDrawingCount(progress, result);
  rankings.bindCard(card, result, configs.find((c) => c.id === result.id));
  card.status.textContent = issue?.copyPrompt ? issue.hint : result.notice || result.error || "";
  card.copy.hidden = !issue?.copyPrompt;
  card.note.hidden = !card.status.textContent;
  card.openDetail.disabled = result.pending;
  card.retry.disabled = retryDisabled(result);
  if (result.id === svgDetailId) refreshSvgDetail(result);
}
function isSvgComparable(id) {
  const card = svgCards.get(id);
  return Boolean(card?.canCompare && card.preview.firstElementChild?.localName === "img");
}
function syncSvgCompareSelection() {
  for (const id of svgCompareIds) {
    if (!isSvgComparable(id)) svgCompareIds.delete(id);
  }
  const count3 = svgCompareIds.size;
  const full = count3 === SVG_COMPARE_LIMIT;
  for (const [id, card] of svgCards) {
    const checked = svgCompareIds.has(id);
    const available = isSvgComparable(id);
    card.selectForCompare.checked = checked;
    card.selectForCompare.disabled = !available || full && !checked;
    card.selectForCompare.parentElement.title = !available ? "\u6682\u65E0\u53EF\u5BF9\u6BD4\u7684\u7ED8\u56FE" : full && !checked ? "\u6700\u591A\u9009\u4E24\u5F20\uFF0C\u8BF7\u5148\u53D6\u6D88\u4E00\u5F20" : "\u52A0\u5165\u7ED8\u56FE\u5BF9\u6BD4";
    card.element.classList.toggle("is-compared", checked);
  }
  const status = count3 ? `\u5DF2\u9009 ${count3} / ${SVG_COMPARE_LIMIT} \u5F20` : "\u52FE\u9009\u4E24\u5F20\u7ED8\u56FE\u8FDB\u884C\u5BF9\u6BD4";
  if (ui.svgCompareCount.textContent !== status) ui.svgCompareCount.textContent = status;
  ui.svgCompareToolbar.hidden = !svgCards.size;
  ui.svgCompareButton.disabled = !full;
}
function toggleSvgCompare(id, checked) {
  if (!checked) svgCompareIds.delete(id);
  else if (isSvgComparable(id) && svgCompareIds.size < SVG_COMPARE_LIMIT) svgCompareIds.add(id);
  syncSvgCompareSelection();
}
function openSvgCompare() {
  syncSvgCompareSelection();
  if (ui.svgCompareButton.disabled) return;
  const pair = [...svgCompareIds].map((id) => results.find((result) => result.id === id));
  if (pair.some((result) => !result)) return;
  ui.svgComparePanels.replaceChildren(...pair.map((result) => {
    const panel2 = node("section", "svg-compare-panel");
    const model = node("div", "svg-result-model");
    const info = targetInfo(configs.find((c) => c.id === result.id) || result, platform, result.model);
    const mark = node("span", "provider-icon");
    const subtitle = node("span");
    renderProviderMark(mark, info, platform, node, icon);
    renderTargetSource(subtitle, info);
    model.append(mark, node("strong", "", result.name), subtitle);
    const preview = node("div", "svg-detail-preview");
    renderSvgImage(preview, result.text, { label: `${result.name} \u7ED8\u5236\u7684\u9E48\u9E55\u9A91\u81EA\u884C\u8F66` });
    panel2.append(model, preview);
    return panel2;
  }));
  openDialog(ui.svgCompareDialog);
  ui.svgComparePanels.scrollTop = 0;
}
function openSvgDetail(id) {
  if (!results.some((result) => result.id === id)) return;
  svgDetailId = id;
  openDrawing(svgCards.get(id)?.openDetail);
  refreshSvgDetail(results.find((result) => result.id === id));
}
function refreshSvgDetail(result = results.find((item) => item.id === svgDetailId)) {
  if (!ui.svgDetailDialog.open || !svgDetailId) return;
  if (!result || result.id !== svgDetailId) {
    ui.svgDetailDialog.close();
    return;
  }
  const config = configs.find((c) => c.id === result.id) || result;
  const since = comparison.runs.startedAtFor(result.id);
  const elapsed = result.loading && since ? Date.now() - since : result.totalMs;
  updateDrawing(result, config, elapsed);
}
function createTestRow(result) {
  const row = node("article", "test-row");
  row.dataset.resultId = result.id;
  row.setAttribute("aria-label", `${result.name} \u7684\u6D4B\u8BD5\u7ED3\u679C`);
  const model = node("div", "row-model");
  const information = node("div", "row-model-info");
  const name = node("strong", "", result.name);
  const modelId = node("small", "", result.model);
  name.title = result.name;
  modelId.title = result.model;
  information.append(name, modelId);
  const providerIcon = node("span", "provider-icon");
  const history = node("div", "row-history");
  history.setAttribute("role", "img");
  history.hidden = true;
  model.append(providerIcon, information, history);
  const answer = node("div", "row-answer");
  const lookup = node("button", "link-button", "\u62C9\u53D6\u6A21\u578B");
  lookup.type = "button";
  lookup.addEventListener("click", () => {
    const config = configs.find((item) => item.id === result.id);
    if (!config || isTesting()) return;
    editModel(config);
    void fetchModels();
  });
  const verdict = node("div", "row-verdict");
  const duration = node("span", "row-duration");
  duration.dataset.mobileLabel = "\u8017\u65F6 ";
  const firstToken = node("span", "row-first-token");
  firstToken.dataset.mobileLabel = "\u9996\u5B57\u5EF6\u8FDF ";
  const average = node("span", "row-average");
  average.dataset.mobileLabel = "\u5E73\u5747 ";
  const tokens = node("span", "row-tokens");
  const cost = node("span", "row-cost");
  cost.dataset.mobileLabel = "\u82B1\u8D39 ";
  const actions = node("div", "row-actions");
  const detail = buttonIcon("arrow-up-right", `\u67E5\u770B ${result.name} \u7684\u5B8C\u6574\u56DE\u7B54`, () => openResult(result.id));
  const retry = buttonIcon("rotate-ccw", `\u91CD\u65B0\u6D4B\u8BD5 ${result.name}`, (event) => {
    void runTest(result.id, event.currentTarget);
  });
  actions.append(detail, retry);
  const fields = arrangeResult(node, { row, model, name, answer, verdict, duration, firstToken, average, tokens, history, cost, actions });
  rowElements.set(result.id, { ...fields, row, name, modelId, providerIcon, history, answer, lookup, verdict, duration, firstToken, average, tokens, cost, detail, retry });
  return row;
}
function updateRowDuration(elements, result) {
  const startedAt = comparison.runs.startedAtFor(result.id);
  const milliseconds = result.loading && startedAt ? Date.now() - startedAt : result.totalMs;
  elements.duration.textContent = result.pending ? "\u2014" : formatFirstTokenDelay(milliseconds);
  elements.duration.title = result.pending ? "\u5C1A\u672A\u8FD0\u884C" : `${Math.round(milliseconds || 0)} ms`;
}
function updateRowAnswer(elements, result) {
  const svgTest = BENCHMARK2 === SVG_BENCHMARK2;
  const answer = svgTest || BENCHMARK2.custom ? null : normalizeAnswer(result.text);
  elements.hasText = Boolean(result.text);
  elements.hasDrawing = svgTest && Boolean(extractSvgOutput(result.text));
  if (result.text) {
    const value = svgTest ? elements.hasDrawing ? "SVG \u5DF2\u751F\u6210" : result.loading ? "\u6B63\u5728\u7ED8\u5236\u2026" : "\u65E0\u5B8C\u6574 SVG" : answer ?? result.text;
    const text2 = node("span", `answer-value${answer === null ? " is-text" : ""}`, value);
    text2.title = result.text;
    elements.answer.replaceChildren(text2);
  } else {
    const issue = modelIssue(result.error);
    const placeholder = node("span", "answer-placeholder", result.loading ? "\u7B49\u5F85\u56DE\u7B54\u2026" : issue?.label || (result.error ? "\u8BF7\u6C42\u5931\u8D25" : result.pending ? "\u5C1A\u672A\u8FD0\u884C" : "\u65E0\u7B54\u6848"));
    placeholder.title = issue?.hint || result.error || "";
    elements.answer.replaceChildren(placeholder);
  }
}
function updateRowFirstToken(elements, result) {
  elements.firstTokenMs = result.firstTokenMs;
  elements.firstToken.textContent = result.loading && result.firstTokenMs === null ? "\u7B49\u5F85\u9996\u5B57" : formatFirstTokenDelay(result.firstTokenMs);
  elements.firstToken.title = Number.isFinite(result.firstTokenMs) ? `\u6700\u65B0\u8BF7\u6C42\u7B54\u6848\u9996\u5B57\u5EF6\u8FDF ${Math.round(result.firstTokenMs)} ms` : result.loading ? "\u6536\u5230\u7B54\u6848\u6587\u672C\u540E\u663E\u793A" : result.pending ? "\u5C1A\u672A\u8FD0\u884C" : "\u6700\u65B0\u8BF7\u6C42\u6CA1\u6709\u53EF\u7528\u7684\u9996\u5B57\u5EF6\u8FDF\u8BB0\u5F55";
}
function updateTestRow(result) {
  const elements = rowElements.get(result.id);
  if (!elements) return;
  elements.name.textContent = result.name;
  const config = configs.find((c) => c.id === result.id) || result;
  const info = targetInfo(config, platform, result.model);
  const label = result.name + " \xB7 " + info.routeLabel;
  elements.name.title = label;
  elements.row.setAttribute("aria-label", label + " \u7684\u6D4B\u8BD5\u7ED3\u679C");
  elements.detail.title = "\u67E5\u770B " + label + " \u7684\u5B8C\u6574\u56DE\u7B54";
  elements.detail.setAttribute("aria-label", elements.detail.title);
  elements.retry.title = "\u91CD\u65B0\u6D4B\u8BD5 " + label;
  elements.retry.setAttribute("aria-label", elements.retry.title);
  renderTargetSource(elements.modelId, info);
  elements.paused.hidden = !info.paused;
  renderProviderMark(elements.providerIcon, info, platform, node, icon);
  updateRowAnswer(elements, result);
  if (!result.loading || elements.verdict.firstElementChild?.dataset.state !== "running") {
    elements.verdict.replaceChildren(verdictBadge(result));
    updateRowDuration(elements, result);
  }
  updateRowFirstToken(elements, result);
  const tokens = resultTokenCount(result.usage);
  const usage = readUsage(result.usage);
  const cacheFraction = usage.cachedInputTokens !== null && usage.inputTokens > 0 ? usage.cachedInputTokens / usage.inputTokens : null;
  elements.tokens.textContent = formatCount(tokens);
  elements.tokens.title = `\u8F93\u5165 ${formatCount(usage.inputTokens)} / \u8F93\u51FA ${formatCount(usage.outputTokens)} / \u7F13\u5B58 ${formatCount(usage.cachedInputTokens)} Tokens`;
  if (usage.cachedInputTokens === null) elements.tokens.title += "\uFF1B\u672A\u6536\u5230\u6709\u6548\u7F13\u5B58\u8BA1\u6570\uFF0C\u4E0D\u4EE3\u8868\u7F13\u5B58\u4E3A 0\u3002\u957F\u5BF9\u8BDD\u4E5F\u4E0D\u80FD\u5F3A\u5236\u4E0A\u6E38\u62A5\u544A\u3002";
  elements.cost.textContent = formatMoney(result.cost?.usd);
  elements.cost.title = Number.isFinite(result.cost?.usd) ? result.cost.complete ? "\u6309\u672C\u6B21\u8BF7\u6C42\u7684\u8BA1\u4EF7\u5FEB\u7167\u4F30\u7B97\uFF08USD\uFF09" : "\u57FA\u51C6\u4F30\u7B97\uFF1A\u7F13\u5B58\u7528\u91CF\u6216\u4EF7\u683C\u672A\u77E5\uFF0C\u6216\u672A\u8BA1 Claude \u7F13\u5B58\u5199\u5165\u52A0\u4EF7" : usage.inputTokens === null || usage.outputTokens === null ? "API \u672A\u8FD4\u56DE\u5B8C\u6574\u8F93\u5165 / \u8F93\u51FA\u7528\u91CF\uFF0C\u65E0\u6CD5\u4F30\u7B97\u8D39\u7528" : "\u672A\u8BBE\u7F6E\u8F93\u5165 / \u8F93\u51FA\u5355\u4EF7\uFF1A\u7F16\u8F91\u6A21\u578B \u2192 \u6A21\u578B\u8BA1\u4EF7\uFF1B\u8BBE\u7F6E\u540E\u91CD\u65B0\u6D4B\u8BD5";
  elements.retry.disabled = retryDisabled(result);
  elements.detail.disabled = Boolean(result.pending);
  renderHistory(elements, result);
  updateResultFields(elements, result, usage, cacheFraction, formatCount, formatPercent);
  updateSvgCard(result, info);
}
function retryDisabled(result) {
  return result.loading || Boolean(comparison.runs.getSingle(result.id)) || !configs.some((config) => config.id === result.id);
}
function visibleResults() {
  const byId = new Map(results.map((result) => [result.id, result]));
  const targets = new Map(configs.filter((c) => selected.has(c.id)).map((c) => [c.id, c]));
  for (const [id, config] of comparison.targets) {
    if (byId.has(id)) targets.set(id, config);
  }
  const shown = [...targets.values()].map((config) => byId.get(config.id) || {
    id: config.id,
    name: config.name,
    model: config.model,
    loading: false,
    pending: true,
    text: "",
    reasoningText: "",
    usage: {},
    firstTokenMs: null,
    totalMs: 0
  });
  return sortByAverageDuration(shown, (result) => timingSeries(historyFor(result.id).entries).average);
}
function updateOverview() {
  syncSvgCompareSelection();
  const shown = visibleResults();
  const summary = taskSummary(shown.filter((result) => !result.pending), BENCHMARK2);
  ui.resultsCount.textContent = String(shown.length);
  ui.runCaption.textContent = shown.length ? `${summary.completed} / ${shown.length} \u5B8C\u6210` : "\u5C1A\u672A\u8FD0\u884C";
  ui.resultOverview.hidden = shown.length < 2 || !summary.completed || BENCHMARK2 === SVG_BENCHMARK2;
  const statistics = [["correct", "\u6B63\u786E", summary.correct], ["incorrect", "\u9519\u8BEF", summary.incorrect], ["neutral", "\u672A\u5B8C\u6210", summary.errors], ["neutral", "\u9700\u6838\u5BF9", summary.unscored]];
  ui.resultOverview.replaceChildren(...statistics.filter(([tone2, , count3]) => count3 > 0 && BENCHMARK2 !== SVG_BENCHMARK2 && (!BENCHMARK2.custom || tone2 === "neutral")).map(([tone2, label, value]) => {
    const stat = node("span", "overview-stat");
    stat.dataset.tone = tone2;
    stat.append(node("span", "", label), node("strong", "", String(value)));
    return stat;
  }));
  ui.historyHeading.hidden = !ui.testRows.querySelector('.history-cell:not([data-state="running"])');
}
var paintedBenchmark;
function renderResults(retry) {
  keepWorkspacePosition(ui.testRows, () => {
    renderBatcher.clear();
    hideHistoryTip();
    if (paintedBenchmark !== BENCHMARK2.id) {
      paintedBenchmark = BENCHMARK2.id;
      rowElements.clear();
      svgCards.clear();
      ui.testRows.replaceChildren();
      ui.svgResults.replaceChildren();
    }
    ui.svgResults.hidden = BENCHMARK2 !== SVG_BENCHMARK2;
    const shown = visibleResults();
    const ids = new Set(shown.map((result) => result.id));
    for (const [id, fields] of rowElements) {
      if (ids.has(id)) continue;
      fields.row.remove();
      rowElements.delete(id);
      svgCards.get(id)?.element.remove();
      svgCards.delete(id);
    }
    for (const result of shown) {
      if (!rowElements.has(result.id)) ui.testRows.append(createTestRow(result));
      if (!ui.svgResults.hidden && !svgCards.has(result.id)) createSvgCard(result);
      updateTestRow(result);
    }
    refreshSvgDetail();
    ui.noResults.hidden = shown.length > 0;
    updateOverview();
    updateControls();
    refreshResultDetail();
  }, retry);
}
function updateDrawingCount(status, result) {
  if (!status.classList.contains("svg-preview-progress")) {
    status.classList.add("svg-preview-progress");
    const rate2 = node("span", "svg-preview-rate");
    rate2.title = "\u6839\u636E\u9996\u6BB5\u4E4B\u540E\u7684\u6587\u672C\u63A5\u6536\u901F\u5EA6\u4F30\u7B97\uFF0C\u6BCF 4 \u4E2A\u5B57\u7B26\u7EA6\u4E3A 1 Token";
    status.replaceChildren(node("span"), rate2);
    const dots = node("drawing-dots");
    dots.setAttribute("aria-hidden", "true");
    status.after(dots);
  }
  const length = result.text?.length || 0;
  const label = "\u6B63\u5728\u7ED8\u5236 \xB7 \u5DF2\u63A5\u6536 " + length.toLocaleString("zh-CN") + " \u5B57\u7B26";
  if (status.firstElementChild.textContent !== label) status.firstElementChild.textContent = label;
  const timing = result.drawingTiming;
  const elapsed = timing && timing.lastAt - timing.firstAt;
  const rate = elapsed >= 250 ? (length - timing.firstLength) * 250 / elapsed : 0;
  const rateLabel = rate > 0 ? "\u7EA6 " + (rate < 1 ? "<1" : Math.round(rate).toLocaleString("zh-CN")) + " t/s" : "";
  if (status.lastElementChild.textContent !== rateLabel) status.lastElementChild.textContent = rateLabel;
}
function updateStreamingRow(result) {
  const progress = svgCards.get(result.id)?.preview.querySelector(".svg-preview-status");
  if (progress) updateDrawingCount(progress, result);
  const elements = rowElements.get(result.id);
  if (!elements) return;
  const drawing = svgCards.has(result.id);
  const firstText = result.text && !elements.hasText;
  const firstDrawing = drawing && !elements.hasDrawing && extractSvgOutput(result.text);
  if (firstText || firstDrawing) {
    updateTestRow(result);
    return;
  }
  if (elements.firstTokenMs !== result.firstTokenMs) updateRowFirstToken(elements, result);
  if (result.text) {
    if (drawing) elements.answer.firstElementChild.title = result.text;
    else updateRowAnswer(elements, result);
  }
  if (result.id === svgDetailId) refreshSvgDetail(result);
}
var renderBatcher = createRenderBatcher((ids) => keepWorkspacePosition(ui.testRows, () => {
  let completed = false;
  for (const id of ids) {
    const result = results.find((item) => item.id === id);
    if (!result) continue;
    if (result.loading) updateStreamingRow(result);
    else {
      updateTestRow(result);
      completed = true;
    }
  }
  if (completed) updateOverview();
  if (ids.includes(detailId)) refreshResultDetail();
}), { delay: 70 });
function updateElapsed() {
  keepWorkspacePosition(ui.testRows, () => {
    for (const result of results) {
      if (!result.loading) continue;
      const elements = rowElements.get(result.id);
      if (elements) updateRowDuration(elements, result);
      if (result.id === svgDetailId) refreshSvgDetail(result);
    }
    if (detailId) refreshResultDetail();
  });
}
function redactError(error, runConfigs = configs) {
  let message2 = String(error?.message || error || "\u672A\u77E5\u9519\u8BEF");
  for (const config of runConfigs) if (config.apiKey) message2 = message2.split(config.apiKey).join("[API Key]");
  return message2.replace(/\bsk-[A-Za-z0-9._-]{8,}\b/g, "[API Key]").slice(0, 500);
}
function stopComparison(view) {
  if (!view.runs.hasActive()) return;
  for (const result of view === comparison ? results : view.results) {
    if (!result.loading) continue;
    const since = view.runs.startedAtFor(result.id);
    if (since) result.totalMs = Math.max(result.totalMs, Date.now() - since);
    Object.assign(result, settleInterruptedResult(result, "\u6D4B\u8BD5\u5DF2\u505C\u6B62"));
  }
  for (const run of view.runs.stopAll()) run.controller.abort();
  if (view === comparison) renderResults();
  else updateLayout();
}
function stopTests() {
  stopComparison(comparison);
  saveResults();
  showToast("\u6D4B\u8BD5\u5DF2\u505C\u6B62\uFF0C\u6536\u5230\u7684\u56DE\u7B54\u5DF2\u4FDD\u7559");
}
async function runTest(targetId = null, retry) {
  if (ui.modelDialog.open || ui.batchDialog.open) return;
  const task = BENCHMARK2;
  const activeRuns = comparison.runs;
  if (!targetId && activeRuns.hasActive()) {
    stopTests();
    return;
  }
  if (targetId && results.find((result) => result.id === targetId)?.loading) return;
  const runConfigs = targetId ? configs.filter((config) => config.id === targetId) : configs.filter((config) => selected.has(config.id));
  if (!runConfigs.length) {
    showToast("\u8BF7\u5148\u9009\u62E9\u6D4B\u8BD5\u6A21\u578B");
    return;
  }
  if (runConfigs.some((config) => !config.model || config.apiKey.length < 8)) {
    showToast("\u8BF7\u8865\u9F50\u6240\u9009\u6A21\u578B\u7684 API Key \u548C\u6A21\u578B ID");
    return;
  }
  const controller = new AbortController();
  const run = targetId ? activeRuns.startSingle(targetId, controller) : activeRuns.startBatch(controller);
  if (!run) return;
  if (!targetId) comparison.targets.clear();
  for (const config of runConfigs) comparison.targets.set(config.id, config);
  const experimentId = crypto.randomUUID();
  latestExperimentId = experimentId;
  storage.set(KEYS.experiment, experimentId);
  if (ui.notification.matches(":popover-open")) ui.notification.hidePopover();
  if (!targetId || resultsPrompt !== BENCHMARK2.prompt) results = [];
  resultsPrompt = BENCHMARK2.prompt;
  const replacements = runConfigs.map((config) => ({ id: config.id, name: config.name, model: config.model, loading: true, pending: false, text: "", reasoningText: "", usage: {}, firstTokenMs: null, totalMs: 0, pricing: normalizePricing(config.pricing), measurementId: crypto.randomUUID(), experimentId, round: 1 }));
  for (const result of replacements) {
    const index = results.findIndex((item) => item.id === result.id);
    if (index < 0) results.push(result);
    else results[index] = result;
  }
  saveResults();
  renderResults(retry);
  const ids = new Set(runConfigs.map((config) => config.id));
  const failPending = (message2) => {
    for (const result of replacements) {
      if (!result.loading || !activeRuns.acceptsResult(run, result.id)) continue;
      result.totalMs = Date.now() - run.startedAt;
      Object.assign(result, settleInterruptedResult(result, message2));
    }
  };
  try {
    const response = await fetch2("/api/compare", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/x-ndjson" },
      body: JSON.stringify({ benchmark: task.id, prompt: task.prompt, configs: runConfigs, retry: targetId ? true : void 0 }),
      signal: controller.signal
    });
    await readComparisonStream(response, (event) => {
      if (event.type === "start") platform.refreshRankings();
      const incoming = event.result;
      if (!incoming || !ids.has(incoming.id) || !activeRuns.acceptsResult(run, incoming.id)) return;
      const result = replacements.find((item) => item.id === incoming.id);
      if (!result || !result.loading) return;
      if (event.type === "timing") {
        if (Number.isFinite(incoming.firstTokenMs) && incoming.firstTokenMs >= 0 && result.firstTokenMs === null) {
          result.firstTokenMs = Math.round(incoming.firstTokenMs);
        }
      } else if (event.type === "delta") {
        const delta = typeof incoming.textDelta === "string" ? incoming.textDelta : "";
        if (task === SVG_BENCHMARK2 && delta) {
          const receivedAt = performance.now();
          result.drawingTiming ??= { firstAt: receivedAt, firstLength: delta.length };
          result.drawingTiming.lastAt = receivedAt;
        }
        result.text += delta;
        result.reasoningText += typeof incoming.reasoningDelta === "string" ? incoming.reasoningDelta : "";
      } else if (event.type === "result") {
        result.loading = false;
        result.text = String(incoming.text || "");
        if (task === SVG_BENCHMARK2 && event.runId) result.measurementId = event.runId + ":" + runConfigs.findIndex((c) => c.id === result.id);
        result.reasoningText = String(incoming.reasoningText || incoming.thinking || "");
        result.model = String(incoming.model || result.model);
        result.usage = incoming.usage && typeof incoming.usage === "object" ? incoming.usage : {};
        result.wire = typeof incoming.wire === "string" ? incoming.wire : null;
        if (Number.isFinite(incoming.firstTokenMs) && incoming.firstTokenMs >= 0) result.firstTokenMs = Math.round(incoming.firstTokenMs);
        result.totalMs = Number.isFinite(incoming.totalMs) ? Math.max(0, incoming.totalMs) : Date.now() - run.startedAt;
        if (incoming.error) result.error = redactError(incoming.error, runConfigs);
        if (incoming.notice) result.notice = redactError(incoming.notice, runConfigs);
        result.cost = estimateCost(result.usage, result.pricing);
        recordMeasurement(result, runConfigs.find((config) => config.id === result.id), task);
        recordHistory(result, runConfigs.find((config) => config.id === result.id), task);
      }
      if (task === BENCHMARK2) {
        renderBatcher.queue(result.id);
        queueResultSave();
      }
    }, { isActive: () => activeRuns.isActive(run), signal: controller.signal });
    if (activeRuns.isActive(run)) failPending("\u6570\u636E\u6D41\u7ED3\u675F\uFF0C\u4F46\u6A21\u578B\u672A\u8FD4\u56DE\u5B8C\u6574\u7ED3\u679C");
  } catch (error) {
    if (!activeRuns.isActive(run)) return;
    const message2 = redactError(error, runConfigs);
    failPending(message2);
    if (task === BENCHMARK2 && !ui.compareView.hidden) showToast(message2);
  } finally {
    platform.refreshTimeline();
    if (activeRuns.finish(run)) {
      if (task === BENCHMARK2) {
        renderResults();
        saveResults();
      } else updateLayout();
    }
  }
}
function readModelForm() {
  const name = ui.modelName.value.trim();
  const model = ui.modelId.value.trim();
  const apiKey = ui.modelApiKey.value.trim();
  const url = new URL(ui.modelBaseUrl.value.trim());
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("API \u5730\u5740\u5FC5\u987B\u4E3A HTTPS\uFF0C\u4E14\u4E0D\u80FD\u5305\u542B\u7528\u6237\u540D\u6216\u5BC6\u7801");
  if (url.search || url.hash) throw new Error("API Base URL \u4E0D\u80FD\u5305\u542B\u67E5\u8BE2\u53C2\u6570\u6216\u7247\u6BB5");
  if (!name || !model || /[\r\n]/.test(name + model)) throw new Error("\u8BF7\u586B\u5199\u6709\u6548\u7684\u540D\u79F0\u548C\u6A21\u578B ID");
  if (apiKey.length < 8 || /[\r\n]/.test(apiKey)) throw new Error("\u8BF7\u586B\u5199\u6709\u6548\u7684 API Key");
  const temperature = ui.modelTemperature.value === "" ? null : Number(ui.modelTemperature.value);
  if (temperature !== null && (!Number.isFinite(temperature) || temperature < 0 || temperature > 2)) throw new Error("Temperature \u5FC5\u987B\u4ECB\u4E8E 0 \u548C 2 \u4E4B\u95F4");
  const pricing = normalizePricing({ input: ui.inputPrice.value, cachedInput: ui.cachedInputPrice.value, output: ui.outputPrice.value });
  return { name, model, apiKey, baseUrl: url.toString().replace(/\/$/, ""), temperature, wire: "auto", reasoningEffort: ui.modelEffort.value, pricing };
}
function cancelModelLookup() {
  modelFetchController?.abort();
  modelFetchController = null;
  ui.loadModels.textContent = "\u62C9\u53D6\u6A21\u578B";
  ui.modelLookupStatus.textContent = "";
  ui.modelOptions.replaceChildren();
  ui.modelCatalog.hidden = true;
}
function editModel(config = null) {
  cancelModelLookup();
  importGeneration += 1;
  ui.modelForm.reset();
  editingId = config?.id || null;
  ui.modelName.value = config?.name || "";
  ui.modelBaseUrl.value = config?.baseUrl || "";
  ui.modelApiKey.value = config?.apiKey || "";
  ui.modelApiKey.type = "password";
  ui.revealKey.replaceChildren(icon("eye"));
  ui.revealKey.setAttribute("aria-label", "\u663E\u793A API Key");
  ui.modelId.value = config?.model || "";
  ui.modelEffort.value = config?.reasoningEffort || "default";
  ui.modelTemperature.value = config?.temperature ?? "";
  const pricing = normalizePricing(config?.pricing);
  ui.inputPrice.value = pricing.input ?? "";
  ui.cachedInputPrice.value = pricing.cachedInput ?? "";
  ui.outputPrice.value = pricing.output ?? "";
  ui.pricingParameters.open = Object.values(pricing).some((value) => value !== null);
  ui.advancedParameters.open = Boolean(config && (config.reasoningEffort !== "default" || config.temperature !== null));
  ui.importConfiguration.open = false;
  ui.importStatus.textContent = "\u6587\u672C\u548C\u622A\u56FE\u53EA\u5728\u672C\u673A\u89E3\u6790";
  ui.configurationTools.hidden = !config;
  formError(ui.modelFormError);
  settings.edit(config);
}
function submitModel(event) {
  event.preventDefault();
  try {
    const values = readModelForm();
    const previous = configs.find((config2) => config2.id === editingId);
    const config = { ...values, id: editingId || crypto.randomUUID() };
    const next = previous ? configs.map((item) => item.id === config.id ? config : item) : [...configs, config];
    saveConfigs(next);
    const requestChanged = previous && ["baseUrl", "apiKey", "model", "reasoningEffort", "temperature", "wire"].some((field) => previous[field] !== config[field]);
    if (isTesting()) {
      renderModels();
      ui.modelDialog.close();
      showToast("\u8BBE\u7F6E\u5C06\u5728\u4E0B\u6B21\u6D4B\u8BD5\u751F\u6548");
      return;
    }
    if (requestChanged) results = results.filter((result) => result.id !== config.id);
    else results = results.map((result) => result.id === config.id ? { ...result, name: config.name } : result);
    if (!previous && selected.size < MAX_MODELS) selected.add(config.id);
    saveSelection();
    saveResults();
    renderModels();
    renderResults();
    ui.modelDialog.close();
    showToast(requestChanged ? "\u914D\u7F6E\u5DF2\u66F4\u65B0\uFF0C\u65E7\u7ED3\u679C\u5DF2\u79FB\u9664" : "\u914D\u7F6E\u5DF2\u4FDD\u5B58");
  } catch (error) {
    formError(ui.modelFormError, redactError(error));
  }
}
function deleteConfiguration() {
  if (!editingId || isTesting()) return;
  const removed = configs.find((config) => config.id === editingId);
  if (!removed) return;
  const index = configs.indexOf(removed);
  const wasSelected = selected.has(removed.id);
  const previousResults = results.filter((result) => result.id === removed.id);
  try {
    saveConfigs(configs.filter((config) => config.id !== removed.id));
    selected.delete(removed.id);
    results = results.filter((result) => result.id !== removed.id);
    saveSelection();
    saveResults();
    renderModels();
    renderResults();
    ui.modelDialog.close();
    showToast("\u914D\u7F6E\u5DF2\u5220\u9664", { label: "\u64A4\u9500", run() {
      if (isTesting() || configs.some((config) => config.id === removed.id)) return;
      try {
        const next = [...configs];
        next.splice(Math.min(index, next.length), 0, removed);
        saveConfigs(next);
        if (wasSelected && selected.size < MAX_MODELS) selected.add(removed.id);
        results.push(...previousResults);
        saveSelection();
        saveResults();
        renderModels();
        renderResults();
      } catch (error) {
        showToast(redactError(error));
      }
    } });
  } catch (error) {
    formError(ui.modelFormError, redactError(error));
  }
}
async function fetchModels() {
  if (modelFetchController) {
    cancelModelLookup();
    return;
  }
  cancelModelLookup();
  const baseUrl = ui.modelBaseUrl.value.trim();
  const apiKey = ui.modelApiKey.value.trim();
  if (!ui.modelBaseUrl.reportValidity() || !ui.modelApiKey.reportValidity()) return;
  try {
    if (new URL(baseUrl).protocol !== "https:") throw new Error("\u8BF7\u4F7F\u7528 HTTPS \u7684 API \u5730\u5740");
  } catch {
    ui.modelLookupStatus.textContent = "\u8BF7\u5148\u586B\u5199\u6709\u6548\u7684 HTTPS API \u5730\u5740";
    return;
  }
  const controller = new AbortController();
  modelFetchController = controller;
  ui.loadModels.textContent = "\u505C\u6B62\u8BFB\u53D6";
  ui.modelLookupStatus.textContent = "\u6B63\u5728\u8BFB\u53D6\u53EF\u7528\u6A21\u578B\u2026";
  try {
    const response = await fetch2("/api/models", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ baseUrl, apiKey, wire: "auto" }), signal: controller.signal });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
    if (modelFetchController !== controller || !ui.modelDialog.open) return;
    const models = (Array.isArray(body.models) ? body.models : []).map((model) => typeof model === "string" ? model : model?.id).filter((model) => typeof model === "string");
    const current = ui.modelId.value.trim();
    const choices = [...new Set(models.filter(Boolean))];
    ui.modelOptions.replaceChildren(new Option("\u9009\u62E9\u76EE\u5F55\u4E2D\u7684\u6A21\u578B\u2026", ""), ...choices.map((model) => new Option(model, model)));
    ui.modelOptions.value = choices.includes(current) ? current : "";
    ui.modelCatalog.hidden = !choices.length;
    const missing = current && !choices.includes(current) ? "\u5F53\u524D ID \u4E0D\u5728\u8FD4\u56DE\u7684\u76EE\u5F55\u4E2D\u3002" : "";
    ui.modelLookupStatus.textContent = choices.length ? `${missing}\u5171 ${choices.length} \u4E2A\u6A21\u578B\uFF1B\u662F\u5426\u53EF\u8C03\u7528\u4EE5\u5B9E\u9645\u6D4B\u8BD5\u4E3A\u51C6\u3002` : "\u4E0A\u6E38\u6CA1\u6709\u8FD4\u56DE\u6A21\u578B\u76EE\u5F55\uFF0C\u53EF\u6309\u670D\u52A1\u5546\u8BF4\u660E\u624B\u52A8\u586B\u5199 ID\u3002";
    (choices.length ? ui.modelOptions : ui.modelId).focus();
  } catch (error) {
    if (modelFetchController === controller) ui.modelLookupStatus.textContent = controller.signal.aborted ? "\u5DF2\u505C\u6B62\u8BFB\u53D6" : redactError(error, [{ apiKey }]);
  } finally {
    if (modelFetchController === controller) {
      modelFetchController = null;
      ui.loadModels.textContent = "\u62C9\u53D6\u6A21\u578B";
    }
  }
}
var batchFields = [
  ["batchModelEnabled", "batchModel", "model"],
  ["batchEffortEnabled", "batchEffort", "reasoningEffort"],
  ["batchTemperatureEnabled", "batchTemperature", "temperature"]
];
function openBatchSettings() {
  if (!selected.size) return;
  ui.batchForm.reset();
  batchFields.forEach(([, field]) => {
    ui[field].disabled = true;
  });
  formError(ui.batchError);
  settings.batch(selected.size);
}
function submitBatch(event) {
  event.preventDefault();
  const updates = {};
  batchFields.forEach(([enabled, field, name]) => {
    if (ui[enabled].checked) updates[name] = name === "temperature" ? ui[field].value === "" ? null : Number(ui[field].value) : ui[field].value.trim();
  });
  if (!Object.keys(updates).length) {
    formError(ui.batchError, "\u8BF7\u81F3\u5C11\u52FE\u9009\u4E00\u4E2A\u8981\u4FEE\u6539\u7684\u5B57\u6BB5");
    return;
  }
  if (Object.hasOwn(updates, "model") && (!updates.model || /[\r\n]/.test(updates.model))) {
    formError(ui.batchError, "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u6A21\u578B ID");
    return;
  }
  try {
    const next = applyBatchConfigUpdates(configs, selected, updates);
    const changedIds = new Set(next.filter((config, index) => config !== configs[index]).map((config) => config.id));
    saveConfigs(next);
    if (isTesting()) {
      renderModels();
      ui.batchDialog.close();
      showToast("\u8BBE\u7F6E\u5C06\u5728\u4E0B\u6B21\u6D4B\u8BD5\u751F\u6548");
      return;
    }
    results = results.filter((result) => !changedIds.has(result.id));
    saveResults();
    renderModels();
    renderResults();
    ui.batchDialog.close();
    showToast(changedIds.size ? `\u5DF2\u66F4\u65B0 ${changedIds.size} \u4E2A\u914D\u7F6E\uFF0C\u76F8\u5173\u65E7\u7ED3\u679C\u5DF2\u79FB\u9664` : "\u53C2\u6570\u6CA1\u6709\u53D8\u5316");
  } catch (error) {
    formError(ui.batchError, redactError(error));
  }
}
function openResult(id) {
  detailId = id;
  ui.resultAnswer.dataset.source = "";
  ui.resultAnswer.svgRenderKey = null;
  ui.resultReasoning.open = false;
  openDialog(ui.resultDialog, ui.resultDialogHeading);
  ui.resultDialog.querySelector(".modal-content").scrollTop = 0;
  refreshResultDetail();
}
function refreshResultDetail() {
  if (!ui.resultDialog.open || !detailId) return;
  const result = results.find((item) => item.id === detailId);
  if (!result) {
    ui.resultDialog.close();
    return;
  }
  const config = configs.find((c) => c.id === result.id) || result;
  const elapsed = result.loading ? Date.now() - (comparison.runs.startedAtFor(result.id) || Date.now()) : result.totalMs;
  updateDetail(result, config, elapsed);
  const source = result.text || (result.loading ? "\u7B49\u5F85\u6A21\u578B\u56DE\u7B54\u2026" : result.error ? "\u6A21\u578B\u6CA1\u6709\u8FD4\u56DE\u7B54\u6848" : "\u65E0\u7B54\u6848");
  const svgTest = BENCHMARK2 === SVG_BENCHMARK2;
  const emptyStatus = svgTest ? svgEmptyStatus(result) : "";
  const renderKey = `${result.loading ? "live" : "done"}:${emptyStatus}:${source}`;
  if (ui.resultAnswer.dataset.source !== renderKey) {
    ui.resultAnswer.dataset.source = renderKey;
    if (svgTest) {
      ui.resultAnswer.__apicheckMarkdownRender = null;
      ui.resultAnswer.classList.remove("markdown-pending");
      renderSvgImage(ui.resultAnswer, result.text, { label: `${result.name} \u7ED8\u5236\u7684\u9E48\u9E55\u9A91\u81EA\u884C\u8F66`, loading: result.loading, emptyStatus });
      const code = node("details", "svg-source");
      code.append(node("summary", "", "\u67E5\u770B SVG \u6E90\u7801"), node("pre", "", result.text));
      animateDisclosure(code);
      ui.resultAnswer.append(code);
    } else if (result.loading) {
      ui.resultAnswer.__apicheckMarkdownRender = null;
      ui.resultAnswer.textContent = source;
      ui.resultAnswer.classList.add("markdown-pending");
    } else {
      const scroller = ui.resultAnswer.closest(".modal-content");
      const scrollTop = scroller.scrollTop;
      void renderMarkdownInto(ui.resultAnswer, source).then(() => {
        if (detailId === result.id) scroller.scrollTop = scrollTop;
      });
    }
  }
  const reasoning = result.reasoningText || result.thinking || "";
  ui.resultReasoning.hidden = !reasoning;
  ui.resultReasoningText.textContent = reasoning;
  formError(ui.resultDetailError, [modelIssue(result.error)?.hint, result.notice || result.error].filter(Boolean).join("\n"));
  ui.copyAnswer.disabled = !result.text;
  ui.retryDetail.disabled = retryDisabled(result);
}
function copyText(value) {
  return copyOutput(value, showToast);
}
function exportResults() {
  const shown = visibleResults().filter((result) => !result.pending);
  const records = BENCHMARK2.custom ? [] : measurementsFor(measurements, configs.filter((config) => selected.has(config.id)));
  if (!shown.length && !records.length) return;
  const payload = taskExport(shown, BENCHMARK2);
  payload.measurements = records;
  payload.usageSummary = summarizeUsage(shown);
  payload.cumulativeUsageSummary = summarizeUsage(records);
  payload.experimentId = latestExperimentId;
  payload.experimentUsageSummary = summarizeUsage(latestExperimentId ? records.filter((record2) => record2.experimentId === latestExperimentId) : shown);
  payload.costCurrency = "USD";
  payload.costBasis = "User-configured per-million-token price snapshots; estimates are not invoices.";
  return platform.exportFile("compare", payload, showToast);
}
function clearResults() {
  if (isTesting() || !results.length) return;
  const previous = results;
  const prompt = resultsPrompt;
  results = [];
  saveResults();
  renderResults();
  showToast("\u7ED3\u679C\u5DF2\u6E05\u9664", { label: "\u64A4\u9500", run() {
    if (isTesting()) return;
    results = previous;
    resultsPrompt = prompt;
    saveResults();
    renderResults();
  } });
}
ui.addModel.addEventListener("click", () => editModel());
ui.emptyAddModel.addEventListener("click", () => editModel());
ui.modelForm.addEventListener("submit", submitModel);
ui.deleteModel.addEventListener("click", deleteConfiguration);
ui.duplicateModel.addEventListener("click", () => {
  if (isTesting()) return;
  editingId = null;
  ui.modelName.value = `${ui.modelName.value.slice(0, 74)} \xB7 \u526F\u672C`;
  ui.modelDialogHeading.textContent = "\u590D\u5236\u6A21\u578B\u914D\u7F6E";
  ui.configurationTools.hidden = true;
  formError(ui.modelFormError);
  ui.modelName.focus();
});
ui.revealKey.addEventListener("click", () => {
  const show = ui.modelApiKey.type === "password";
  ui.modelApiKey.type = show ? "text" : "password";
  ui.revealKey.replaceChildren(icon(show ? "eye-off" : "eye"));
  ui.revealKey.setAttribute("aria-label", show ? "\u9690\u85CF API Key" : "\u663E\u793A API Key");
});
ui.loadModels.addEventListener("click", () => {
  void fetchModels();
});
ui.modelOptions.addEventListener("change", () => {
  if (ui.modelOptions.value) {
    ui.modelId.value = ui.modelOptions.value;
    ui.modelLookupStatus.textContent = "\u5DF2\u586B\u5165\u6A21\u578B ID\uFF0C\u4FDD\u5B58\u540E\u53EF\u91CD\u65B0\u6D4B\u8BD5\u3002";
  }
});
ui.modelId.addEventListener("input", () => {
  ui.modelOptions.value = ui.modelId.value.trim();
});
ui.modelBaseUrl.addEventListener("input", cancelModelLookup);
ui.modelApiKey.addEventListener("input", cancelModelLookup);
ui.batchSettings.addEventListener("click", openBatchSettings);
ui.batchForm.addEventListener("submit", submitBatch);
batchFields.forEach(([enabled, field]) => ui[enabled].addEventListener("change", () => {
  ui[field].disabled = !ui[enabled].checked;
}));
ui.startTest.addEventListener("click", () => {
  void runTest();
});
function renderBenchmark() {
  const svgTest = BENCHMARK2.id === SVG_BENCHMARK2.id;
  ui.questionHeading.textContent = BENCHMARK2.name;
  ui.questionCategory.textContent = svgTest ? "SVG \u7ED8\u56FE" : "\u903B\u8F91\u63A8\u7406";
  ui.questionDescription.textContent = svgTest ? "\u7528\u540C\u4E00\u9053\u7ED8\u56FE\u9898\u6BD4\u8F83\u5404\u6A21\u578B\u7684\u9020\u578B\u3001\u6784\u56FE\u4E0E SVG \u8868\u8FBE\u3002\u5B8C\u6574\u56FE\u50CF\u5C06\u76F4\u63A5\u663E\u793A\u5728\u7ED3\u679C\u533A\u3002" : "\u9ED1\u8272\u888B\u5B50\u91CC\u6709\u82F9\u679C\u5473\u3001\u6843\u5B50\u5473\u548C\u897F\u74DC\u5473\u7CD6\u679C\uFF0C\u6BCF\u79CD\u5206\u4E3A\u5706\u5F62\u4E0E\u4E94\u89D2\u661F\u5F62\uFF0C\u5F62\u72B6\u53EF\u4EE5\u9760\u624B\u611F\u5206\u8FA8\u3002";
  ui.candyQuestion.hidden = svgTest;
  ui.svgQuestion.hidden = !svgTest;
  ui.questionRules.textContent = svgTest ? "\u4E0D\u4F7F\u7528\u5916\u90E8\u5DE5\u5177 / \u4EC5\u8FD4\u56DE\u5B8C\u6574 SVG" : "\u4E0D\u4F7F\u7528\u5916\u90E8\u5DE5\u5177 / \u4EC5\u8FD4\u56DE\u7B54\u6848";
  ui.referenceAnswer.hidden = svgTest;
  ui.resultsRule.closest(".results-footnote").hidden = svgTest;
  ui.resultsRule.textContent = svgTest ? "" : BENCHMARK2.custom ? "\u81EA\u5B9A\u4E49\u63D0\u793A\u8BCD\uFF0C\u8BF7\u624B\u52A8\u6838\u5BF9\u7B54\u6848\u3002" : "\u5224\u5B9A\u89C4\u5219\uFF1A\u56DE\u7B54\u6B63\u6587\u5305\u542B 21 \u5373\u6B63\u786E\uFF1B\u5355\u9898\u8868\u73B0\u4E0D\u4EE3\u8868\u7EFC\u5408\u80FD\u529B\u3002";
}
function switchBenchmark(next) {
  if (BENCHMARK2 === next) return;
  Object.assign(comparison, { results, latestExperimentId, configs: new Set(configs) });
  BENCHMARK2 = next;
  comparison = benchmarkViews.get(next);
  storage.set(KEYS.benchmark, next.id);
  const unchanged = new Set(configs.filter((c) => comparison.configs.has(c)).map((c) => c.id));
  results = comparison.results.filter((r) => unchanged.has(r.id) || comparison.targets.has(r.id));
  resultsPrompt = next.prompt;
  latestExperimentId = comparison.latestExperimentId;
  storage.set(KEYS.experiment, latestExperimentId);
  if (ui.notification.matches(":popover-open")) ui.notification.hidePopover();
  saveResults();
  renderBenchmark();
  renderResults();
}
ui.copyPrompt.addEventListener("click", () => {
  void copyText(BENCHMARK2.prompt);
});
ui.copyAnswer.addEventListener("click", () => {
  void copyText(results.find((result) => result.id === detailId)?.text || "");
});
ui.retryDetail.addEventListener("click", () => {
  if (detailId) void runTest(detailId);
});
ui.exportTest.addEventListener("click", exportResults);
ui.clearTest.addEventListener("click", clearResults);
ui.svgCompareButton.addEventListener("click", openSvgCompare);
document.querySelectorAll("[data-close-dialog]:not([data-close-dialog=svgDetailDialog])").forEach((button) => button.addEventListener("click", () => $2(button.dataset.closeDialog).close()));
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("close", () => {
    if (dialog === ui.modelDialog) {
      cancelModelLookup();
      importGeneration += 1;
      ui.modelApiKey.value = "";
    }
    if (dialog === ui.resultDialog) detailId = null;
    if (dialog === ui.svgDetailDialog) svgDetailId = null;
    if (dialog === ui.svgCompareDialog) ui.svgComparePanels.replaceChildren();
    const opener = dialogOpeners.get(dialog);
    if (opener?.isConnected && !opener.disabled) opener.focus({ preventScroll: true });
    dialogOpeners.delete(dialog);
  });
});
document.addEventListener("keydown", (event) => {
  if (event.isComposing || [...document.querySelectorAll("dialog")].some((dialog) => dialog.open)) return;
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && document.body.dataset.mode === "compare") {
    event.preventDefault();
    void runTest();
  }
  if (event.key === "Escape" && isTesting() && document.body.dataset.mode === "compare") {
    event.preventDefault();
    stopTests();
  } else if (event.key === "Escape" && historyTipAnchor) hideHistoryTip();
});
window.addEventListener("pagehide", () => {
  for (const view of benchmarkViews.values()) stopComparison(view);
  saveResults();
});
for (const radio of [ui.modePelican, ui.modeCandy]) {
  radio.addEventListener("change", () => {
    if (!radio.checked) return;
    document.body.dataset.mode = "compare";
    ui.compareView.hidden = false;
    switchBenchmark(radio === ui.modePelican ? SVG_BENCHMARK2 : CANDY_BENCHMARK);
  });
}
ui.testRows.addEventListener("pointerdown", (event) => {
  historyPointer = event.pointerType || "mouse";
});
ui.testRows.addEventListener("pointerover", (event) => {
  const cell = event.pointerType === "mouse" ? event.target.closest?.(".history-cell") : null;
  if (cell) showEntryTip(cell);
});
ui.testRows.addEventListener("pointerout", (event) => {
  if (event.pointerType !== "mouse" || !event.target.closest?.(".history-cell")) return;
  if (!event.relatedTarget?.closest?.(".history-cell")) hideHistoryTip(90);
});
ui.testRows.addEventListener("click", (event) => {
  const cell = event.target.closest?.(".history-cell");
  if (!cell) return;
  if (historyPointer !== "mouse" && historyTipAnchor === cell) hideHistoryTip();
  else showEntryTip(cell);
});
ui.testRows.addEventListener("focusin", (event) => {
  const strip = event.target.closest?.(".row-history");
  if (!strip?.matches(":focus-visible")) return;
  const { entries } = historyFor(strip.closest(".test-row")?.dataset.resultId);
  if (entries.length) showHistoryTip(strip, historySummaryLines(entries));
});
ui.testRows.addEventListener("focusout", (event) => {
  if (event.target.closest?.(".row-history") && historyTipAnchor === event.target) hideHistoryTip();
});
document.addEventListener("pointerdown", (event) => {
  if (historyTipAnchor && !event.target.closest?.(".history-cell")) hideHistoryTip();
}, { capture: true });
window.addEventListener("scroll", () => {
  if (historyTipAnchor) hideHistoryTip();
}, { capture: true, passive: true });
window.addEventListener("resize", () => {
  if (historyTipAnchor) hideHistoryTip();
});
var restored = restoreResultSnapshot(storage.read(KEYS.results), { allowedIds: new Set(configs.map((config) => config.id)) });
if (restored && restored.prompt === BENCHMARK2.prompt) {
  results = restored.results;
  resultsPrompt = restored.prompt;
} else storage.remove(KEYS.results);
if (storage.get(KEYS.history) === null && !BENCHMARK2.custom && restored?.prompt === BENCHMARK2.prompt) {
  answerHistory = seedHistory(restored.results, configs, { at: restored.savedAt, prompt: restored.prompt });
  if (Object.keys(answerHistory.models).length) storage.set(KEYS.history, answerHistory);
}
renderBenchmark();
renderModels();
renderResults();
document.body.dataset.mode = "compare";
ui.modePelican.checked = BENCHMARK2 === SVG_BENCHMARK2;
ui.modeCandy.checked = BENCHMARK2 === CANDY_BENCHMARK;
async function refreshModels() {
  await platform.refresh();
  const previous = new Map(configs.map((c) => [c.id, c]));
  configs = normalizeSavedConfigs(storage.read(KEYS.configs, [])).map((c) => previous.get(c.id) || c);
  const available = new Set(configs.map((c) => c.id));
  const removed = [...selected].filter((id) => !available.has(id));
  selected = rememberedSelection();
  if (removed.length) saveSelection();
  clearIdleTargets();
  renderModels();
  renderResults();
  return removed.length;
}
var updateDetail = mountResultDetail({ ui, node, icon, platform, formatCount, formatMoney, verdictBadge });
var { openDrawing, updateDrawing, rememberDeselection, settings, update: updateLayout } = mount2({
  ui,
  icon,
  node,
  svgNode,
  platform,
  rankings,
  configs: () => configs,
  showToast,
  refresh: refreshModels,
  openDialog,
  copyText,
  toggleSelection,
  rowForModel,
  editor: {
    current: () => BENCHMARK2,
    apply(text2) {
      if (isTesting() || !BENCHMARK2.setPrompt(text2)) return;
      comparison.targets.clear();
      results = [];
      resultsPrompt = BENCHMARK2.prompt;
      latestExperimentId = null;
      storage.set(KEYS.experiment, null);
      storage.set(KEYS.benchmark, BENCHMARK2.id);
      saveResults();
      renderBenchmark();
      renderResults();
      showToast(BENCHMARK2.custom ? "\u5DF2\u4FDD\u5B58\u81EA\u5B9A\u4E49\u63D0\u793A\u8BCD" : "\u5DF2\u6062\u590D\u9ED8\u8BA4\u63D0\u793A\u8BCD");
    }
  },
  busy(radio) {
    if (!radio) return isTesting();
    const task = radio === ui.modePelican ? SVG_BENCHMARK2 : CANDY_BENCHMARK;
    return benchmarkViews.get(task).runs.hasActive();
  },
  selectedIds: () => selected
});
} startPlugin().catch(() => { document.getElementById('loading').textContent = '玉衡加载失败，请重新打开插件或检查本地记录。'; });
