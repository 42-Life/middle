// import { styles } from "../constants/styles";
// import type { StepDistributionRow } from "../constants/types";
//
// export function StatsDistributionTable({
//                                            distribution,
//                                        }: {
//     distribution: readonly StepDistributionRow[];
// }) {
//     return (
//         <table className={styles.statsTable}>
//             <colgroup>
//                 <col />
//                 <col />
//             </colgroup>
//             <thead>
//             <tr>
//                 <th scope="col">Additional steps</th>
//                 <th scope="col">Attempts</th>
//             </tr>
//             </thead>
//             <tbody>
//             {distribution.map((row) => (
//                 <tr key={row.key}>
//                     <th scope="row">{row.label}</th>
//                     <td>{row.attempts}</td>
//                 </tr>
//             ))}
//             </tbody>
//         </table>
//     );
// }
