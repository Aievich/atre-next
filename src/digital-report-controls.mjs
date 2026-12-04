// Report controls adapted from the supplied offline report bundle.
export function bindDigitalReport(root) {
	let observer;
	(function() {
		root.addEventListener(`click`, function(t) {
			var n = t.target.closest(`[data-toggle-row]`);
			if (n) {
				var r = (root.ownerDocument ?? root).getElementById(n.getAttribute(`aria-controls`)), i = n.getAttribute(`aria-expanded`) !== `true`;
				n.setAttribute(`aria-expanded`, String(i)), r && (r.hidden = !i);
			} else {
				var a = t.target.closest(`.th-sort`);
				a && e(a);
			}
		});
		function e(e) {
			var t = e.closest(`table`), n = e.closest(`th`), r = t.tBodies[0], i = +e.dataset.sort, a = e.dataset.type === `number`, o = n.getAttribute(`aria-sort`) === `descending` ? 1 : -1;
			n.getAttribute(`aria-sort`) === `none` && a && (o = -1);
			var s = i + +!!t.querySelector(`thead .tbl-x`), c = [];
			Array.prototype.forEach.call(r.querySelectorAll(`tr[data-row]`), function(e) {
				var t = e.nextElementSibling;
				c.push({
					r: e,
					n: t && t.classList.contains(`tbl-note`) ? t : null
				});
			});
			function l(e) {
				var t = e.r.children[s], n = t.getAttribute(`data-v`);
				return a ? n === `` || n == null ? NaN : parseFloat(n) : t.textContent.trim().toLowerCase();
			}
			c.sort(function(e, t) {
				var n = l(e), r = l(t);
				return a ? isNaN(n) ? 1 : isNaN(r) ? -1 : (n - r) * o : n < r ? -o : n > r ? o : 0;
			}), c.forEach(function(e) {
				r.appendChild(e.r), e.n && r.appendChild(e.n);
			}), Array.prototype.forEach.call(t.querySelectorAll(`th[aria-sort]`), function(e) {
				e.setAttribute(`aria-sort`, `none`);
			}), n.setAttribute(`aria-sort`, o < 0 ? `descending` : `ascending`);
		}
	})();
	(function() {
		var e = root.querySelector(`[data-report]`);
		if (!e) return;
		window.matchMedia(`(prefers-reduced-motion: reduce)`);
		var t = Array.prototype.slice.call(e.querySelectorAll(`[data-sec]`)), n = {};
		e.querySelectorAll(`[data-toc]`).forEach(function(e) {
			n[e.dataset.toc] = e;
		});
		function r(e) {
			Object.keys(n).forEach(function(t) {
				t === e ? n[t].setAttribute(`aria-current`, `true`) : n[t].removeAttribute(`aria-current`);
			});
		}
		if (t.length) {
			if (r(t[0].id.replace(/^sec-/, ``)), `IntersectionObserver` in window) {
				var i = {}, a = observer = new IntersectionObserver(function(e) {
					e.forEach(function(e) {
						i[e.target.id] = e.isIntersecting ? e.boundingClientRect.top : null;
					});
					var n = t.filter(function(e) {
						return i[e.id] != null;
					});
					n.length && r(n[0].id.replace(/^sec-/, ``));
				}, { rootMargin: `-20% 0px -70% 0px` });
				t.forEach(function(e) {
					a.observe(e);
				});
			}
			e.addEventListener(`click`, function(e) {
				var t = e.target.closest(`[data-toc]`);
				t && r(t.dataset.toc);
			});
		}
		var o = e.querySelector(`[data-rp-q]`), s = e.querySelector(`[data-rp-hits]`), c = function(e) {
			return e.replace(/&/g, `&amp;`).replace(/</g, `&lt;`).replace(/>/g, `&gt;`);
		};
		function l() {
			var e = o.value.trim().toLowerCase();
			if (e.length < 2) {
				s.hidden = !0, s.innerHTML = ``;
				return;
			}
			var n = [];
			function r(e) {
				for (var t = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), n = [], r; r = t.nextNode();) {
					var i = r.nodeValue.replace(/\s+/g, ` `).trim();
					i && n.push(i);
				}
				return n.join(` `);
			}
			t.forEach(function(t) {
				var i = t.querySelector(`.sec-h`).textContent, a = r(t), o = a.toLowerCase(), s = o.indexOf(e);
				if (!(s < 0)) {
					for (var l = 0, u = s; u >= 0;) l++, u = o.indexOf(e, u + e.length);
					var d = Math.max(0, s - 60);
					n.push(`<li><a href="#` + t.id + `"><strong>` + c(i) + `</strong>` + (d ? `…` : ``) + c(a.slice(d, s)) + `<mark>` + c(a.slice(s, s + e.length)) + `</mark>` + c(a.slice(s + e.length, s + e.length + 90)) + `…<span class="hit-n"> Совпадений: ` + l + `</span></a></li>`);
				}
			}), s.hidden = !1, s.innerHTML = n.length ? `<p><strong>Найдено в разделах: ` + n.length + `</strong></p><ul>` + n.join(``) + `</ul>` : `<p>В тексте доклада ничего не нашлось.</p>`;
		}
		o.addEventListener(`input`, l), o.form.addEventListener(`submit`, function(e) {
			e.preventDefault(), l();
		}), o.addEventListener(`keydown`, function(e) {
			e.key === `Escape` && (o.value = ``, l());
		}), s.addEventListener(`click`, function(e) {
			e.target.closest(`a`) && (s.hidden = !0);
		}), e.querySelectorAll(`[data-cycle]`).forEach(function(e) {
			var t = e.querySelectorAll(`.cy-btn`), n = e.querySelectorAll(`.cy-panel`);
			e.classList.add(`is-js`);
			function r(e) {
				t.forEach(function(t) {
					t.setAttribute(`aria-pressed`, String(t.dataset.step === e));
				}), n.forEach(function(t) {
					t.hidden = t.dataset.step !== e;
				});
			}
			t.forEach(function(e) {
				e.addEventListener(`click`, function() {
					r(e.dataset.step);
				});
			}), r(t[0].dataset.step);
		}), e.querySelectorAll(`[data-copy]`).forEach(function(t) {
			t.addEventListener(`click`, function() {
				var n = root.querySelector(t.dataset.copy), r = e.querySelector(`[data-copy-status]`), i = function(e) {
					r && (r.textContent = e ? `Скопировано` : `Не удалось скопировать: выделите текст вручную`), setTimeout(function() {
						r && (r.textContent = ``);
					}, 3e3);
				};
				if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(n.textContent).then(function() {
					i(!0);
				}, function() {
					i(!1);
				});
				else {
					var a = document.createRange();
					a.selectNodeContents(n);
					var o = getSelection();
					o.removeAllRanges(), o.addRange(a);
					try {
						i(document.execCommand(`copy`));
					} catch {
						i(!1);
					}
				}
			});
		});
	})();
	var l = (e, t) => typeof e == `number` ? e : t[e.param];
	var u = {
		compound: (e, t) => (n) => l(e.base, t) * (1 + l(e.rate, t) / 100) ** (n - e.from),
		"compound-plus-increment": (e, t) => {
			let n = u.compound(e, t);
			return (r) => n(r) + (r <= e.until ? l(e.increment, t) * (r - e.from) / (e.until - e.from) : l(e.increment, t) * (1 + l(e.rateAfter, t) / 100) ** (r - e.until));
		},
		"piecewise-linear": (e) => (t) => {
			let n = e.points;
			for (let e = 0; e < n.length - 1; e++) {
				let [r, i] = n[e], [a, o] = n[e + 1];
				if (t >= r && t <= a) return i + (o - i) * (t - r) / (a - r);
			}
			return n[n.length - 1][1];
		}
	};
	Object.keys(u);
	function d(e) {
		return Object.fromEntries(e.params.map((e) => [e.id, e.default]));
	}
	function f(e, t = d(e)) {
		let n = [];
		for (let t = e.years.from; t <= e.years.to; t++) n.push(t);
		return {
			years: n,
			series: e.series.map((e) => {
				let r = u[e.formula](e.args, t);
				return {
					id: e.id,
					label: e.label,
					values: n.map((e) => r(e))
				};
			})
		};
	}
	function p(e, t = 1, n = !1) {
		let [r, i] = Math.abs(e).toFixed(t).split(`.`), a = r.replace(/\B(?=(\d{3})+(?!\d))/g, `\xA0`);
		return `${e < 0 ? `−` : n && e > 0 ? `+` : ``}${a}${i ? `,` + i : ``}`;
	}
	var m = 760;
	var h = 340;
	var g = 56;
	var _ = 20;
	var v = [
		`siniy`,
		`siniy-temnyj`,
		`tekst-vtor`,
		`seryj`
	];
	var y = {
		solid: `siniy`,
		dashed: `siniy-temnyj`,
		dotted: `tekst-vtor`
	};
	var b = (e) => String(e).replace(/&/g, `&amp;`).replace(/</g, `&lt;`).replace(/>/g, `&gt;`).replace(/"/g, `&quot;`);
	function x(e) {
		let t = /* @__PURE__ */ new Set();
		return e.map((e) => {
			let n = e.style || `solid`, r = e.color || y[n];
			return !e.color && t.has(r) && (r = v.find((e) => !t.has(e)) || r), t.add(r), {
				color: r,
				dash: n
			};
		});
	}
	function S(e, t) {
		t === e && (t = e + 1);
		let n = (t - e) / 5, r = 10 ** Math.floor(Math.log10(n)), i = n / r, a = (i <= 1 ? 1 : i <= 2 ? 2 : i <= 5 ? 5 : 10) * r, o = Math.floor(e / a) * a, s = Math.ceil(t / a) * a, c = [];
		for (let e = o; e <= s + a / 2; e += a) c.push(+e.toFixed(10));
		return {
			lo: o,
			hi: s,
			ticks: c
		};
	}
	function C(e) {
		let { xs: t, series: n } = e, r = e.decimals ?? 1, i = t.every((e) => typeof e == `number`), a = n.flatMap((e) => e.values.filter((e) => typeof e == `number`)), o = S(Math.min(0, ...a, e.axis?.min ?? 1 / 0), Math.max(...a, e.axis?.max ?? -1 / 0)), s = i ? Math.min(...t) : 0, c = i ? Math.max(...t) : t.length - 1, l = (e, t) => g + (i ? e - s : t) / (c - s || 1) * 628, u = (e) => _ + (1 - (e - o.lo) / (o.hi - o.lo)) * 280, d = x(n), f = ``;
		for (let e of o.ticks) f += `<line class="lc-grid" x1="${g}" x2="684" y1="${u(e).toFixed(1)}" y2="${u(e).toFixed(1)}"/><text class="lc-tick" x="48" y="${(u(e) + 4).toFixed(1)}" text-anchor="end">${p(e, Math.abs(e) < 10 && e % 1 ? 1 : 0)}</text>`;
		let v = e.xTicks || (i ? [
			t[0],
			...t.filter((e, n) => n && n < t.length - 1 && (t.length < 8 || n % Math.ceil(t.length / 6) === 0)),
			t[t.length - 1]
		] : t.filter((e, n) => n % Math.ceil(t.length / 7) === 0));
		for (let e of new Set(v)) {
			let n = t.indexOf(e);
			f += `<text class="lc-tick" x="${l(e, n).toFixed(1)}" y="322" text-anchor="middle">${b(e)}</text>`;
		}
		f += `<line class="lc-axis" x1="${g}" x2="684" y1="${u(o.lo).toFixed(1)}" y2="${u(o.lo).toFixed(1)}"/>`;
		let y = [];
		n.forEach((e, n) => {
			let r = ``, i = !1, a = null;
			e.values.forEach((e, n) => {
				typeof e == `number` ? (r += `${i ? `L` : `M`}${l(t[n], n).toFixed(1)} ${u(e).toFixed(1)} `, i = !0, a = [
					l(t[n], n),
					u(e),
					e
				]) : i = !1;
			}), r && (f += `<path class="lc-line c-${d[n].color} d-${d[n].dash}" d="${r.trim()}"/>`, a && y.push({
				x: a[0],
				y: a[1],
				v: a[2],
				color: d[n].color
			}));
		}), y.sort((e, t) => e.y - t.y);
		let C = -99;
		for (let e of y) {
			let t = Math.max(e.y + 4, C + 15);
			C = t, f += `<circle class="lc-dot c-${e.color}" cx="${e.x.toFixed(1)}" cy="${e.y.toFixed(1)}" r="4"/><text class="lc-end c-${e.color}" x="${(e.x + 9).toFixed(1)}" y="${t.toFixed(1)}">${p(e.v, r)}</text>`;
		}
		return `<svg class="lc" viewBox="0 0 ${m} ${h}" role="img" aria-label="${b(e.alt)}" focusable="false">${f}</svg>`;
	}
	function w(e) {
		let t = x(e);
		return `<ul class="lc-legend">${e.map((e, n) => e.legend === !1 ? `` : `<li><i class="lc-sw c-${t[n].color} d-${t[n].dash}" aria-hidden="true"></i>${b(e.label)}</li>`).join(``)}</ul>`;
	}
	root.querySelectorAll(`[data-calc]`).forEach(function(e) {
		var t = JSON.parse(e.querySelector(`[data-calc-json]`).textContent), n = d(t), r = Object.assign({}, n), i = e.querySelector(`[data-calc-reset]`), a = e.querySelector(`[data-calc-chart]`), o = e.querySelector(`[data-calc-legend]`), s = t.decimals;
		function c() {
			var c = f(t, r), l = t.series.map(function(e, t) {
				return {
					label: e.label,
					style: e.style,
					values: c.series[t].values
				};
			});
			a.innerHTML = C({
				id: `c`,
				xs: c.years,
				series: l,
				decimals: s,
				alt: t.alt,
				xTicks: t.xTicks
			}), o.innerHTML = w(l), t.series.forEach(function(n, r) {
				var i = c.series[r].values;
				t.readoutYears.forEach(function(r) {
					var a = e.querySelector(`[data-ro="` + n.id + `:` + r + `"]`);
					a && (a.textContent = p(i[r - t.years.from], s));
				});
				var a = e.querySelector(`[data-mult="` + n.id + `"]`);
				a && (a.textContent = `в\xA0` + p(i[i.length - 1] / i[0], 1) + `\xA0раза`), c.years.forEach(function(t, r) {
					var a = e.querySelector(`[data-dt="` + n.id + `:` + t + `"]`);
					a && (a.textContent = p(i[r], 2));
				});
			}), i.hidden = !t.params.some(function(e) {
				return r[e.id] !== n[e.id];
			});
		}
		e.addEventListener(`input`, function(n) {
			var i = n.target.closest(`[data-param]`);
			if (i) {
				var a = t.params.filter(function(e) {
					return e.id === i.dataset.param;
				})[0];
				r[a.id] = parseFloat(i.value);
				var o = p(r[a.id], a.decimals == null ? 1 : a.decimals) + `\xA0` + a.unit.replace(/ /g, `\xA0`);
				e.querySelector(`[data-out="` + a.id + `"]`).textContent = o, i.setAttribute(`aria-valuetext`, o.replace(/ /g, ` `)), c();
			}
		}), i.addEventListener(`click`, function() {
			t.params.forEach(function(t) {
				r[t.id] = n[t.id];
				var i = e.querySelector(`[data-param="` + t.id + `"]`);
				i.value = n[t.id];
				var a = p(n[t.id], t.decimals == null ? 1 : t.decimals) + `\xA0` + t.unit.replace(/ /g, `\xA0`);
				e.querySelector(`[data-out="` + t.id + `"]`).textContent = a;
			}), c(), e.querySelector(`[data-param]`).focus();
		});
	});
	function nt(e, t, n) {
		if (![
			e,
			t,
			n
		].every(Number.isFinite) || e < 0 || t <= 0 || n < 0 || n > 100) throw RangeError(`Некорректные исходные данные сценария замещения выручки`);
		let r = e * n / 100;
		return {
			loss: r,
			growthPct: r / t * 100,
			targetRevenue: t + r
		};
	}
	root.querySelectorAll(`[data-sensitivity]`).forEach((e) => {
		let t = JSON.parse(e.querySelector(`[data-sensitivity-json]`).textContent), n = e.querySelector(`[data-sensitivity-input]`), r = e.querySelector(`[data-sensitivity-reset]`), i = (e) => new Intl.NumberFormat(`ru-RU`, {
			minimumFractionDigits: 1,
			maximumFractionDigits: 1
		}).format(e);
		function a() {
			let r = Number(n.value), a = nt(t.exposedRevenue, t.replacementRevenue, r);
			e.querySelector(`[data-sensitivity-input-value]`).textContent = i(r) + ` %`, e.querySelector(`[data-sensitivity-loss]`).textContent = i(a.loss) + ` ` + t.unit, e.querySelector(`[data-sensitivity-growth]`).textContent = i(a.growthPct) + ` %`, e.querySelector(`[data-sensitivity-target]`).textContent = i(a.targetRevenue) + ` ` + t.unit;
		}
		n.disabled = !1, r.disabled = !1, n.addEventListener(`input`, a), r.addEventListener(`click`, () => {
			n.value = t.reduction.default, a();
		}), a();
	});
	return () => observer?.disconnect();
}
