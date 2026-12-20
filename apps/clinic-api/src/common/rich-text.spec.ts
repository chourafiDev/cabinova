import { describe, expect, it } from 'vitest';
import { richOrNull } from './rich-text.js';

describe('richOrNull', () => {
  it('keeps the editor formatting and drops the rest', () => {
    expect(
      richOrNull(
        '<p style="text-align: right; color: red">Toux <em>sèche</em></p><ul><li>a</li></ul><a href="x">lien</a><script>x</script>',
      ),
    ).toBe('<p style="text-align:right">Toux <em>sèche</em></p><ul><li>a</li></ul>lien');
  });

  it("keeps a numbered list's start (ordonnance lines), nothing else on it", () => {
    expect(richOrNull('<ol start="2" type="a" class="x"><li><p>Doliprane</p></li></ol>')).toBe(
      '<ol start="2"><li><p>Doliprane</p></li></ol>',
    );
  });

  it('keeps headings, and a colour or one of the fonts on a span', () => {
    expect(
      richOrNull(
        '<h2 style="text-align: center; color: red">Titre</h2><h6>Petit</h6>' +
          '<p><span style="color: #0f766e; font-size: 40px">vert</span> ' +
          '<span style="font-family: &quot;Times New Roman&quot;, serif">times</span> ' +
          '<span style="color: rgb(190, 18, 60)">rouge</span></p>',
      ),
    ).toBe(
      '<h2 style="text-align:center">Titre</h2><h6>Petit</h6>' +
        '<p><span style="color:#0f766e">vert</span> ' +
        '<span style="font-family:&quot;Times New Roman&quot;, serif">times</span> ' +
        '<span style="color:rgb(190, 18, 60)">rouge</span></p>',
    );
  });

  it('keeps the HTML the editor gives (trailing semicolons, quoted fonts)', () => {
    expect(
      richOrNull(
        '<h4>Vue pour <span style="color: rgb(190, 18, 60);">bilan</span>, en ' +
          '<span style="color: rgb(15, 118, 110); font-family: Georgia, serif;">Georgia</span>.</h4>' +
          '<p><span style="font-family: &quot;Times New Roman&quot;, serif;">x</span></p>',
      ),
    ).toBe(
      '<h4>Vue pour <span style="color:rgb(190, 18, 60)">bilan</span>, en ' +
        '<span style="color:rgb(15, 118, 110);font-family:Georgia, serif">Georgia</span>.</h4>' +
        '<p><span style="font-family:&quot;Times New Roman&quot;, serif">x</span></p>',
    );
  });

  it('keeps a blank line between paragraphs', () => {
    expect(richOrNull('<p>a</p><p></p><p>b</p>')).toBe('<p>a</p><p></p><p>b</p>');
  });

  it('keeps Comic Sans MS', () => {
    expect(
      richOrNull('<p><span style="font-family: &quot;Comic Sans MS&quot;, cursive;">x</span></p>'),
    ).toBe('<p><span style="font-family:&quot;Comic Sans MS&quot;, cursive">x</span></p>');
  });

  it('drops colours and fonts it does not know', () => {
    expect(
      richOrNull(
        '<p><span style="color: url(x); font-family: Papyrus">a</span>' +
          '<span style="color: expression(alert(1))">b</span></p>',
      ),
    ).toBe('<p><span>a</span><span>b</span></p>');
  });

  it('gives null when no text is left', () => {
    expect(richOrNull('<p></p>')).toBeNull();
    expect(richOrNull('<p> <br /></p>')).toBeNull();
    expect(richOrNull('')).toBeNull();
    expect(richOrNull(null)).toBeNull();
  });

  it('keeps plain text as it is', () => {
    expect(richOrNull('Fièvre depuis 3 jours')).toBe('Fièvre depuis 3 jours');
  });
});
