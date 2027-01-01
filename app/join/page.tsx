import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { fullName, teamOf } from "@/components/match";
import { PlayerFields, PositionField } from "@/components/player-fields";
import { SignIn } from "@/components/sign-in";
import { TeamOptions } from "@/components/team-options";
import { currentAccount } from "@/lib/account";
import { getLeague } from "@/lib/data";
import { mailReady } from "@/lib/mail";
import { accountCode } from "@/lib/squads";
import { deleteProfile, leave, saveProfile } from "../squad-actions";

export const metadata: Metadata = { title: "Player sign-up", description: "Register as a player on UBfut, so coaches can pick you and your matches and goals are kept on your page." };

export default async function Join() {
  const [league, me] = await Promise.all([getLeague(), currentAccount()]);
  const player = me?.player;
  return (
    <div className="narrow">
      <p className="crumb"><Link href="/more">More</Link></p>
      <h1>{me ? "Your player profile" : "Player sign-up"}</h1>
      {!me ? (
        <>
          <p className="lede">Register so your coach can pick you, and your matches and goals are kept on your own page. Use the same email each time you come back.</p>
          {mailReady() ? <SignIn /> : <p className="empty">Sign-up isn’t open yet.</p>}
        </>
      ) : (
        <>
          {me.declined && !player && <p className="notes">Your Director of Sports didn’t accept this profile. If that’s a mistake, talk to them, then send your details again.</p>}
          {player?.approved ? (
            <>
              <p className="notes"><b>Verified.</b> {fullName(teamOf(league, player.teamId), league)}, {player.level} level. <Link href={`/players/${player.id}`}>See your page</Link></p>
              <ActionForm action={saveProfile} submit="Save position" className="stack" keep><PositionField value={player.position} /></ActionForm>
              <p className="muted">To correct your name, department or level, ask your faculty’s Director of Sports.</p>
            </>
          ) : (
            <>
              {player && <p className="notes"><b>Waiting to be verified.</b> Your page opens once your coach calls you up. Your code is <b>{accountCode(player.id)}</b>. If someone else signed up with your name, give your coach this code so they pick you.</p>}
              <ActionForm key={player?.id ?? "new"} action={saveProfile} submit={player ? "Save changes" : "Register"} className="stack" keep>
                <PlayerFields player={player} teams={<TeamOptions league={league} departmentsOnly />} />
              </ActionForm>
              <p className="muted">Once you’re verified, anyone can see these details, your matches, goals and cards.</p>
            </>
          )}
          <section>
            <h2>Your account</h2>
            <p>Signed in with {me.email}. Only you can see this.</p>
            <div className="steps">
              <form action={leave}><button type="submit" className="quiet">Sign out</button></form>
              <ActionForm action={deleteProfile} submit="Delete my profile" quiet confirm="Delete your profile and email for good? Your goals stay in match results, without your name." />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
