'use strict';
const WorkshopSurvey = (() => {
  const catalog = {"version": "survey-v2", "abilities": [{"id": "survey-v2-001", "name": "クリティカル", "category": "攻撃系", "confirmed": null}, {"id": "survey-v2-002", "name": "範囲", "category": "攻撃系", "confirmed": null}, {"id": "survey-v2-003", "name": "貫通", "category": "攻撃系", "confirmed": null}, {"id": "survey-v2-004", "name": "連撃", "category": "攻撃系", "confirmed": null}, {"id": "survey-v2-005", "name": "鈍感", "category": "攻撃系", "confirmed": null}, {"id": "survey-v2-006", "name": "迎撃", "category": "攻撃系", "confirmed": null}, {"id": "survey-v2-007", "name": "巨人狩り", "category": "攻撃系", "confirmed": null}, {"id": "survey-v2-008", "name": "連鎖", "category": "攻撃系", "confirmed": null}, {"id": "survey-v2-009", "name": "根性", "category": "防御・生存系", "confirmed": "発動率100％、1回。"}, {"id": "survey-v2-010", "name": "復活", "category": "防御・生存系", "confirmed": "発動率50％、1回。"}, {"id": "survey-v2-011", "name": "吸血", "category": "防御・生存系", "confirmed": null}, {"id": "survey-v2-012", "name": "再生", "category": "防御・生存系", "confirmed": null}, {"id": "survey-v2-013", "name": "回避", "category": "防御・生存系", "confirmed": null}, {"id": "survey-v2-014", "name": "バリア", "category": "防御・生存系", "confirmed": null}, {"id": "survey-v2-015", "name": "反射", "category": "防御・生存系", "confirmed": null}, {"id": "survey-v2-016", "name": "不動", "category": "防御・生存系", "confirmed": null}, {"id": "survey-v2-017", "name": "不死身", "category": "防御・生存系", "confirmed": null}, {"id": "survey-v2-018", "name": "毒", "category": "状態異常・妨害系", "confirmed": null}, {"id": "survey-v2-019", "name": "火傷", "category": "状態異常・妨害系", "confirmed": null}, {"id": "survey-v2-020", "name": "鈍足", "category": "状態異常・妨害系", "confirmed": null}, {"id": "survey-v2-021", "name": "凍結", "category": "状態異常・妨害系", "confirmed": null}, {"id": "survey-v2-022", "name": "睡眠", "category": "状態異常・妨害系", "confirmed": null}, {"id": "survey-v2-023", "name": "撃退", "category": "状態異常・妨害系", "confirmed": null}, {"id": "survey-v2-024", "name": "呪縛", "category": "状態異常・妨害系", "confirmed": null}, {"id": "survey-v2-025", "name": "沈黙", "category": "状態異常・妨害系", "confirmed": null}, {"id": "survey-v2-026", "name": "誘惑", "category": "状態異常・妨害系", "confirmed": null}, {"id": "survey-v2-027", "name": "治癒", "category": "味方支援系", "confirmed": null}, {"id": "survey-v2-028", "name": "鼓舞", "category": "味方支援系", "confirmed": null}, {"id": "survey-v2-029", "name": "守護", "category": "味方支援系", "confirmed": null}, {"id": "survey-v2-030", "name": "浄化", "category": "味方支援系", "confirmed": null}, {"id": "survey-v2-031", "name": "蘇生", "category": "味方支援系", "confirmed": null}, {"id": "survey-v2-032", "name": "飛行", "category": "移動・身体特性系", "confirmed": "「迎撃」を持つ相手だけが飛行中のキャラクターを攻撃できます。"}, {"id": "survey-v2-033", "name": "突進", "category": "移動・身体特性系", "confirmed": "移動速度が3倍になります。"}, {"id": "survey-v2-034", "name": "隠密", "category": "移動・身体特性系", "confirmed": null}, {"id": "survey-v2-035", "name": "不眠", "category": "対策・耐性系", "confirmed": null}, {"id": "survey-v2-036", "name": "耐毒", "category": "対策・耐性系", "confirmed": null}, {"id": "survey-v2-037", "name": "耐熱", "category": "対策・耐性系", "confirmed": null}, {"id": "survey-v2-038", "name": "耐寒", "category": "対策・耐性系", "confirmed": null}, {"id": "survey-v2-039", "name": "強心", "category": "対策・耐性系", "confirmed": null}, {"id": "survey-v2-040", "name": "必中", "category": "対策・耐性系", "confirmed": null}, {"id": "survey-v2-041", "name": "魂封じ", "category": "対策・耐性系", "confirmed": null}, {"id": "survey-v2-042", "name": "探知", "category": "対策・耐性系", "confirmed": null}, {"id": "survey-v2-043", "name": "分身", "category": "特殊系", "confirmed": "発動率100％。分身は元と同じサイズです。"}, {"id": "survey-v2-044", "name": "分裂", "category": "特殊系", "confirmed": null}, {"id": "survey-v2-045", "name": "自爆", "category": "特殊系", "confirmed": null}]};
  const index = new Map(catalog.abilities.map(a=>[a.id,a]));
  const detailsFor = selection => selection.filter(k=>index.has(k)).map(k=>{
    const {id,name,category}=index.get(k);
    return {id,name,category};
  });
  const previousIds = new Set(["brace", "soften", "rush", "parry", "slow", "mend", "splash", "paperwall", "inkwipe", "thirdstroke", "overprint", "foldback", "inheritcolor", "blankcall", "flight"]);
  function validSelection(sel,allowed){
    return Array.isArray(sel)&&new Set(sel).size===sel.length&&
      Array.from(sel).every(k=>allowed.has(k)||(sel.length===1&&special.has(k)));
  }
  function migrate(w){
    if(w.previous15!==undefined&&!validSelection(w.previous15,previousIds))return false;
    if(w.format!=='4.1-D1.6')return true;
    if(w.intent){
      if(!exact(w.intent,['name','motif','attack','ability'])||!validSelection(w.intent.ability,previousIds))return false;
      w.previous15=w.intent.ability.slice();
      Object.assign(w.intent,{ability:[],abilityCatalog:catalog.version,abilityDetails:[]});
    }
    w.format='4.1-D1.7';w.consent=false;delete w.consentVersion;
    return true;
  }
  const special = new Map([['none', '特になし'], ['unknown', 'わからない']]);
  const ratings = ['未回答', 'とても使いにくい', '使いにくい', '普通', '使いやすい', 'とても使いやすい'];
  const exact = (obj, names) => !!obj && Object.getPrototypeOf(obj) === Object.prototype &&
    Object.keys(obj).length === names.length && names.every(k => Object.hasOwn(obj, k));
  const textOK = (s, max = 80) => typeof s === 'string' && s.length <= max &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s);
  function valid(w) {
    if (!w) return false;
    const { intent: a, feedback: f } = w;
    if (!w.finished && a === undefined && f === undefined) return true;
    if (!exact(a, ['name', 'motif', 'attack', 'ability','abilityCatalog','abilityDetails']) ||
        !exact(f, ['experience', 'usability', 'comment'])) return false;
    const sel = a.ability;
    return textOK(a.name) && textOK(a.motif) && textOK(a.attack) && textOK(f.comment, 300) &&
      a.abilityCatalog===catalog.version && validSelection(sel,index) &&
      JSON.stringify(a.abilityDetails)===JSON.stringify(detailsFor(sel)) &&
      [null, true, false].includes(f.experience) && [null, 1, 2, 3, 4, 5].includes(f.usability);
  }

  function node(parent, tag, text = '', cls = '') {
    const child = document.createElement(tag);
    if (cls) child.className = cls;
    if (text) child.textContent = text;
    parent.append(child);
    return child;
  }
  function option(parent, id, text) {
    const b = node(parent, 'button', text);
    b.id = id;
    b.type = 'button';
    return b;
  }
  function field(parent, key, label, example, value) {
    const box = node(parent, 'label', label, 'sq-field');
    const multiline = key === 'comment';
    const input = node(box, multiline ? 'textarea' : 'input');
    input.id = 'f_' + key;
    input.autocomplete = 'off';
    input.maxLength = multiline ? 300 : 80;
    input.placeholder = example;
    input.value = value ?? '';
  }
  function skillPicker(parent,selection){
    const picker=node(parent,'details','','sq-skills');
    picker.id='f_ability';
    const header=node(picker,'summary','特殊能力');
    const status=node(header,'span','','sq-count');
    status.setAttribute('aria-live','polite');
    const panel=node(parent,'div','','sq-picked');
    panel.setAttribute('aria-label','選択済み能力');
    picker.prepend(header);
    node(picker,'p','いくつでも選べます。選んだ名前の × で解除できます。説明は確認済みの内容だけを表示します。','sq-note');
    const extras=node(picker,'div','','sq-actions');
    const boxes=[],categories=[];
    const groups=[...new Set(catalog.abilities.map(a=>a.category))];
    function update(){
      const chosen=boxes.filter(b=>b.checked);
      status.textContent=chosen.length ? special.get(chosen[0].value)||chosen.length+'個選択':'未回答';
      for(const b of boxes)b.parentElement.classList.toggle('sq-active',b.checked);
      for(const {badge,items} of categories){
        const count=items.filter(b=>b.checked).length;
        badge.textContent=count+' / '+items.length;
        badge.classList.toggle('marked',count>0);
      }
      panel.replaceChildren();panel.hidden=!chosen.length;
      for(const b of chosen){
        const name=special.get(b.value)||index.get(b.value).name;
        const chip=option(panel,'remove_'+b.value,name+' ×');
        chip.setAttribute('aria-label',name+'を解除');
        chip.onclick=()=>{b.checked=false;update()};
      }
    }
    function choice(target,id,name,description){
      const l=node(target,'label'),b=node(l,'input');
      b.type='checkbox';b.id='ability_'+id;b.name='ability';b.value=id;
      b.checked=selection.includes(id);
      const caption=node(l,'span',name);
      if(description)node(caption,'span',description,'sq-description');
      boxes.push(b);
      b.onchange=()=>{
        if(b.checked)for(const other of boxes)
          if(b!==other&&(special.has(id)||special.has(other.value)))other.checked=false;
        update()
      };
      return b
    }
    for(const [id,name] of special)choice(extras,id,name);
    picker.append(panel);
    for(const category of groups){
      const part=node(picker,'details','','sq-group');
      const summary=node(part,'summary',category);
      const badge=node(summary,'span','','sq-group-count');
      const grid=node(part,'div','','sq-options');
      const items=catalog.abilities.filter(a=>a.category===category)
        .map(a=>choice(grid,a.id,a.name,a.confirmed));
      categories.push({badge,items});
    }
    const reset=option(picker,'ability_clear','未回答に戻す');
    reset.className='sq-reset';
    reset.onclick=()=>{for(const b of boxes)b.checked=false;update()};
    const done=option(picker,'ability_done','選択を閉じる');
    done.onclick=()=>{picker.open=false;header.focus()};
    picker.ontoggle=()=>{if(picker.open)extras.after(panel);else picker.after(panel)};
    update()
  }
  function mount(parent, work) {
    const a = work.intent || {}, f = work.feedback || {};
    parent.replaceChildren();
    parent.classList.add('sq');
    field(parent, 'name', 'キャラクター名', '例：ファイアドラゴン', a.name);
    field(parent, 'motif', '何を描いた？', '例：炎を吐く翼のあるキャラクター', a.motif);
    field(parent, 'attack', '攻撃方法', '例：剣で攻撃する、口から炎を吐く', a.attack);
    skillPicker(parent, a.ability ?? []);
    const expGroup = node(parent, 'fieldset');
    node(expGroup, 'legend', 'ドット絵を描いた経験はありますか？');
    const exp = node(expGroup, 'div', '', 'sq-actions');
    const choices = [['yes', 'あり', true], ['no', 'なし', false], ['clear', '未回答', null]];
    function mark(group, selected) {
      for (const b of group.children) b.setAttribute('aria-pressed', String(b === selected));
    }
    for (const [id, name, value] of choices) {
      const b = option(exp, 'experience_' + id, name);
      b.onclick = () => mark(exp, b);
      b.setAttribute('aria-pressed', String((f.experience ?? null) === value));
    }
    const ratingGroup = node(parent, 'fieldset');
    node(ratingGroup, 'legend', '工房の使いやすさ');
    const scale = node(ratingGroup, 'div', '', 'sq-scale');
    const caption = node(ratingGroup, 'div', '', 'sq-caption');
    const result = node(caption, 'span');
    result.setAttribute('aria-live', 'polite');
    function rate(i) {
      mark(scale, scale.children[i - 1]);
      result.textContent = ratings[i];
    }
    for (let n = 1; n <= 5; n++) {
      const b = option(scale, 'usability_' + n, String(n));
      b.setAttribute('aria-label', n + ' ' + ratings[n]);
      b.onclick = () => rate(n);
    }
    const hints = document.createElement('div');
    hints.className = 'sq-hints';
    node(hints, 'span', ratings[1]);
    node(hints, 'span', ratings[5]);
    scale.after(hints);
    const clear = option(caption, 'usability_clear', '未回答に戻す');
    clear.className = 'sq-reset';
    clear.onclick = () => rate(0);
    rate(f.usability ?? 0);
    field(parent, 'comment', '改善してほしい点', '例：ペンの太さを変えにくかった', f.comment);
  }
  function read(parent) {
    const get = q => parent.querySelector(q);
    const value = key => get('#f_' + key).value.trim();
    const ability = Array.from(parent.querySelectorAll('#f_ability input:checked'), e => e.value);
    const picked = id => get('#experience_' + id).getAttribute('aria-pressed') === 'true';
    const experience = picked('yes') ? true : picked('no') ? false : null;
    const score = get('.sq-scale [aria-pressed="true"]');
    const usability = score ? Number(score.textContent) : null;
    return {
      intent: {name: value('name'), motif: value('motif'), attack: value('attack'), ability, abilityCatalog:catalog.version, abilityDetails:detailsFor(ability)},
      feedback: {experience, usability, comment: value('comment')}
    };
  }
  return Object.freeze({mount, read, valid, migrate});
})();
