import * as flags from 'country-flag-icons/string/3x2';
import countries from '../src/lib/data/countries.json';
import siteContent from '../static/site-content.json';

// Keep the editable data intact. The UI needs one label and one SVG per selectable
// country, without the emoji or a separate module for each flag.
const rows = countries
	.filter((country) => country.iso3)
	.map(({ iso3, iso2, name }) => [iso3, iso2, name, flags[iso2 as keyof typeof flags]]);

export const clientData = {
	__SITE_CONTENT__: JSON.stringify(siteContent),
	__COUNTRY_DATA__: JSON.stringify(rows)
};
