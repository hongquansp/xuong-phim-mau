// =============================================================================
// schema.mjs — Bộ kiểm JSON Schema tối giản dùng chung (studio.mjs, ứng dụng Xưởng Phim)
//
// Hỗ trợ: $ref (#/…), const, enum, type, minLength/maxLength, pattern, minimum/maximum,
// minItems/maxItems, items, required, properties, additionalProperties (false | schema),
// propertyNames.pattern. Đủ cho các schema trong _workflows/schemas/.
// =============================================================================

export const clen = (s) => [...String(s).normalize('NFC')].length; // số ký tự (code point)

export function typeOk(v, t) {
  switch (t) {
    case 'null': return v === null;
    case 'string': return typeof v === 'string';
    case 'boolean': return typeof v === 'boolean';
    case 'integer': return Number.isInteger(v);
    case 'number': return typeof v === 'number' && Number.isFinite(v);
    case 'array': return Array.isArray(v);
    case 'object': return v !== null && typeof v === 'object' && !Array.isArray(v);
    default: return false;
  }
}
export const typeName = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Kiểm v theo schema s (root để giải $ref); đẩy lỗi dạng "đường_dẫn: mô tả" vào errs. */
export function validateSchema(v, s, root, p, errs) {
  if (s.$ref) {
    const target = s.$ref.replace(/^#\//, '').split('/').reduce((o, k) => o?.[k], root);
    if (!target) { errs.push(`${p}: không giải được $ref ${s.$ref}`); return; }
    return validateSchema(v, target, root, p, errs);
  }
  if ('const' in s && !same(v, s.const)) errs.push(`${p}: phải bằng ${JSON.stringify(s.const)}, đang là ${JSON.stringify(v)}`);
  if (s.enum && !s.enum.some((e) => same(e, v))) errs.push(`${p}: ${JSON.stringify(v)} không thuộc [${s.enum.join(', ')}]`);
  if (s.type) {
    const types = Array.isArray(s.type) ? s.type : [s.type];
    if (!types.some((t) => typeOk(v, t))) { errs.push(`${p}: sai kiểu — cần ${types.join('|')}, đang là ${typeName(v)}`); return; }
  }
  if (typeof v === 'string') {
    if (s.minLength !== undefined && clen(v) < s.minLength) errs.push(`${p}: ngắn hơn ${s.minLength} ký tự`);
    if (s.maxLength !== undefined && clen(v) > s.maxLength) errs.push(`${p}: dài ${clen(v)} > ${s.maxLength} ký tự`);
    if (s.pattern && !new RegExp(s.pattern, 'u').test(v)) errs.push(`${p}: "${v}" không khớp mẫu ${s.pattern}`);
  }
  if (typeof v === 'number') {
    if (s.minimum !== undefined && v < s.minimum) errs.push(`${p}: ${v} < tối thiểu ${s.minimum}`);
    if (s.maximum !== undefined && v > s.maximum) errs.push(`${p}: ${v} > tối đa ${s.maximum}`);
  }
  if (Array.isArray(v)) {
    if (s.minItems !== undefined && v.length < s.minItems) errs.push(`${p}: cần ít nhất ${s.minItems} phần tử, đang có ${v.length}`);
    if (s.maxItems !== undefined && v.length > s.maxItems) errs.push(`${p}: tối đa ${s.maxItems} phần tử`);
    if (s.items) v.forEach((x, i) => validateSchema(x, s.items, root, `${p}[${i}]`, errs));
  }
  if (typeOk(v, 'object')) {
    for (const k of s.required || []) if (!(k in v)) errs.push(`${p}: thiếu trường bắt buộc "${k}"`);
    for (const [k, x] of Object.entries(v)) {
      if (s.propertyNames?.pattern && !new RegExp(s.propertyNames.pattern, 'u').test(k)) errs.push(`${p}: tên khóa "${k}" không khớp mẫu ${s.propertyNames.pattern}`);
      if (s.properties && k in s.properties) validateSchema(x, s.properties[k], root, `${p}.${k}`, errs);
      else if (s.additionalProperties === false) errs.push(`${p}: trường lạ "${k}" (schema không cho phép)`);
      else if (s.additionalProperties && typeof s.additionalProperties === 'object') validateSchema(x, s.additionalProperties, root, `${p}.${k}`, errs); // bảng khóa → giá trị cùng khuôn
    }
  }
}

/** Tiện dụng: trả mảng lỗi (rỗng = đạt). */
export function validate(obj, schema) {
  const errs = [];
  validateSchema(obj, schema, schema, '$', errs);
  return errs;
}
