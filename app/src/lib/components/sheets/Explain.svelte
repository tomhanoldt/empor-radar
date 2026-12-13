<script lang="ts">
	import type { LeagueModel } from '$lib/model/league';

	let { model }: { model: LeagueModel } = $props();
	const hAdv = $derived(Math.round((model.ratings.H - 1) * 100));
	const ngames = $derived(model.ratings.ngames);
	const pseudo = $derived(model.config.pseudoGames);
</script>

<details class="explain">
	<summary>Wie wird die Gewinnchance berechnet?</summary>
	<div class="ex">
		<p>
			Grundlage ist ein <b>Negative-Binomial-Modell</b> – eine robustere Variante des
			Poisson-Modells, die die starke Tor-Streuung dieser Liga (viele knappe Spiele und einzelne
			Kantersiege) berücksichtigt und dadurch weniger überheblich schätzt. Für jedes Team wird eine
			<b>Angriffs- und Abwehrstärke</b> geschätzt (im Verhältnis zum Ligaschnitt).
		</p>
		<p>
			<b>Wichtig – der Spielplan zählt mit:</b> die Stärken werden nicht aus reinen Torsummen
			abgelesen, sondern aus allen bekannten Einzel-Ergebnissen <i>iterativ</i> gelöst – dabei
			fließt ein, <b>gegen wen</b> die Tore fielen. Ein 5:0 gegen den Tabellenführer zählt also mehr
			als ein 5:0 gegen das Schlusslicht (Stärke des Spielplans). Das Modell nutzt dafür {ngames} bekannte
			Liga-Ergebnis{ngames === 1 ? '' : 'se'}.
		</p>
		<p>
			Wo noch nicht alle Einzelspiele eines Teams eingetragen sind, wird für dieses Team anteilig
			auf seine <b>Tabellen-Tore</b> zurückgegriffen. Zu Saisonbeginn werden alle Werte zudem
			bewusst
			<b>zum Ligaschnitt gezogen</b> (Shrinkage, {pseudo} „virtuelle" Spiele).
			<b>Je mehr echte Ergebnisse</b> eingetragen sind, desto schärfer wird die Prognose.
		</p>
		<p>
			Dazu kommt ein aus den Daten geschätzter <b>Heimvorteil</b> (aktuell ≈ +{hAdv}%). Alle
			Stellschrauben stehen im <code>config</code>-Block der Datei.
		</p>
	</div>
</details>
